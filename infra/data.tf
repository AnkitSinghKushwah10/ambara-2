# One encrypted EFS file system holds two things:
#  - Postgres data for the database container (/pgdata), so data survives restarts and redeploys
#  - uploaded product photos (/uploads), shared by every API task
# AWS Backup takes a daily backup of the whole file system and keeps it for 14 days.

resource "random_password" "db" {
  length  = 32
  special = false
}

resource "random_password" "jwt" {
  length  = 48
  special = false
}

resource "random_password" "admin" {
  length  = 20
  special = false
}

resource "aws_efs_file_system" "data" {
  encrypted        = true
  performance_mode = "generalPurpose"
  throughput_mode  = "elastic"
  lifecycle_policy {
    transition_to_ia = "AFTER_30_DAYS"
  }
  tags = { Name = "${var.name}-data" }
}

resource "aws_efs_mount_target" "data" {
  count           = 2
  file_system_id  = aws_efs_file_system.data.id
  subnet_id       = aws_subnet.public[count.index].id
  security_groups = [aws_security_group.efs.id]
}

# The API container runs as the "node" user (uid 1000).
resource "aws_efs_access_point" "uploads" {
  file_system_id = aws_efs_file_system.data.id
  posix_user {
    uid = 1000
    gid = 1000
  }
  root_directory {
    path = "/uploads"
    creation_info {
      owner_uid   = 1000
      owner_gid   = 1000
      permissions = "755"
    }
  }
}

# The official postgres:17-alpine image runs as the "postgres" user (uid 70).
resource "aws_efs_access_point" "pgdata" {
  file_system_id = aws_efs_file_system.data.id
  posix_user {
    uid = 70
    gid = 70
  }
  root_directory {
    path = "/pgdata"
    creation_info {
      owner_uid   = 70
      owner_gid   = 70
      permissions = "700"
    }
  }
}

resource "aws_backup_vault" "main" {
  name = var.name
}

resource "aws_backup_plan" "daily" {
  name = "${var.name}-daily"
  rule {
    rule_name         = "daily"
    target_vault_name = aws_backup_vault.main.name
    schedule          = "cron(0 21 * * ? *)" # 02:30 IST
    lifecycle {
      delete_after = 14
    }
  }
}

resource "aws_iam_role" "backup" {
  name = "${var.name}-backup"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "backup.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy_attachment" "backup" {
  role       = aws_iam_role.backup.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup"
}

resource "aws_backup_selection" "efs" {
  name         = "${var.name}-efs"
  plan_id      = aws_backup_plan.daily.id
  iam_role_arn = aws_iam_role.backup.arn
  resources    = [aws_efs_file_system.data.arn]
}

resource "aws_secretsmanager_secret" "app" {
  name                    = "${var.name}/app"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({
    DATABASE_URL   = "postgres://ambara:${random_password.db.result}@db.${var.name}.internal:5432/ambara"
    DB_PASSWORD    = random_password.db.result
    JWT_SECRET     = random_password.jwt.result
    ADMIN_PASSWORD = random_password.admin.result
    SMTP_URL       = var.smtp_url
  })
}
