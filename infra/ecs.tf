# Containers: the web shop (Next.js) and the API (Node) run on ECS Fargate behind one
# load balancer and scale out on CPU and traffic. Postgres runs as a single container
# with its data on EFS, reachable only from the API at db.ambara.internal.

locals {
  site_url = (
    var.site_url != "" ? var.site_url :
    var.domain != "" ? "https://${var.domain}" :
    var.cdn ? "https://${aws_cloudfront_distribution.site[0].domain_name}" :
    "${var.domain_cert_arn != "" ? "https" : "http"}://${aws_lb.main.dns_name}"
  )
  # The web server calls the API through the load balancer directly (inside AWS), not through CloudFront.
  api_internal_url = "${local.https ? "https" : "http"}://${local.https && var.domain != "" ? var.domain : aws_lb.main.dns_name}"
  log              = { for s in ["web", "api", "db"] : s => "/ecs/${var.name}/${s}" }
}

data "aws_caller_identity" "me" {}

resource "aws_ecr_repository" "app" {
  for_each             = toset(["web", "api"])
  name                 = "${var.name}/${each.key}"
  image_tag_mutability = "MUTABLE"
  force_delete         = false
  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "app" {
  for_each   = aws_ecr_repository.app
  repository = each.value.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 20 images"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 20 }
      action       = { type = "expire" }
    }]
  })
}

resource "aws_cloudwatch_log_group" "svc" {
  for_each          = local.log
  name              = each.value
  retention_in_days = 30
}

resource "aws_ecs_cluster" "main" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_ecs_cluster_capacity_providers" "main" {
  cluster_name       = aws_ecs_cluster.main.name
  capacity_providers = ["FARGATE", "FARGATE_SPOT"]
  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
  }
}

resource "aws_service_discovery_private_dns_namespace" "internal" {
  name = "${var.name}.internal"
  vpc  = aws_vpc.main.id
}

resource "aws_service_discovery_service" "db" {
  name = "db"
  dns_config {
    namespace_id = aws_service_discovery_private_dns_namespace.internal.id
    dns_records {
      ttl  = 10
      type = "A"
    }
  }
  health_check_custom_config {}
  # The API reads back this block differently from what was sent; ignore it so plans stay clean.
  lifecycle {
    ignore_changes = [health_check_custom_config]
  }
}

# ---------- IAM ----------
data "aws_iam_policy_document" "ecs_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "execution" {
  name               = "${var.name}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execution_secrets" {
  name = "read-app-secret"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = aws_secretsmanager_secret.app.arn }]
  })
}

resource "aws_iam_role" "task" {
  name               = "${var.name}-ecs-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

resource "aws_iam_role_policy" "task_efs" {
  name = "efs-mount"
  role = aws_iam_role.task.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
      Resource = aws_efs_file_system.data.arn
    }]
  })
}

# ---------- Task definitions ----------
locals {
  secret = aws_secretsmanager_secret.app.arn
  logcfg = { for k, v in local.log : k => {
    logDriver = "awslogs"
    options   = { "awslogs-group" = v, "awslogs-region" = var.region, "awslogs-stream-prefix" = k }
  } }
}

resource "aws_ecs_task_definition" "db" {
  family                   = "${var.name}-db"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }
  volume {
    name = "pgdata"
    efs_volume_configuration {
      file_system_id     = aws_efs_file_system.data.id
      transit_encryption = "ENABLED"
      authorization_config {
        access_point_id = aws_efs_access_point.pgdata.id
        iam             = "ENABLED"
      }
    }
  }
  container_definitions = jsonencode([{
    name         = "db"
    image        = var.db_image
    essential    = true
    user         = "70:70"
    portMappings = [{ containerPort = 5432, protocol = "tcp" }]
    environment = [
      { name = "POSTGRES_USER", value = "ambara" },
      { name = "POSTGRES_DB", value = "ambara" },
      { name = "PGDATA", value = "/var/lib/postgresql/data/pg" },
    ]
    secrets     = [{ name = "POSTGRES_PASSWORD", valueFrom = "${local.secret}:DB_PASSWORD::" }]
    mountPoints = [{ sourceVolume = "pgdata", containerPath = "/var/lib/postgresql/data" }]
    healthCheck = {
      command     = ["CMD-SHELL", "pg_isready -U ambara -d ambara"]
      interval    = 10
      timeout     = 5
      retries     = 5
      startPeriod = 60
    }
    stopTimeout      = 60
    logConfiguration = local.logcfg["db"]
  }])
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${var.name}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }
  volume {
    name = "uploads"
    efs_volume_configuration {
      file_system_id     = aws_efs_file_system.data.id
      transit_encryption = "ENABLED"
      authorization_config {
        access_point_id = aws_efs_access_point.uploads.id
        iam             = "ENABLED"
      }
    }
  }
  container_definitions = jsonencode([{
    name         = "api"
    image        = "${aws_ecr_repository.app["api"].repository_url}:latest"
    essential    = true
    portMappings = [{ containerPort = 4000, protocol = "tcp" }]
    environment = [
      { name = "PORT", value = "4000" },
      { name = "NODE_ENV", value = "production" },
      { name = "UPLOAD_DIR", value = "/app/uploads" },
      { name = "DATABASE_SSL", value = "false" },
      { name = "APP_URL", value = local.site_url },
      { name = "CORS_ORIGIN", value = local.site_url },
      { name = "ADMIN_EMAIL", value = var.admin_email },
      { name = "MAIL_FROM", value = var.mail_from },
      { name = "SEED_DEMO", value = tostring(var.seed_demo) },
    ]
    secrets = [
      { name = "DATABASE_URL", valueFrom = "${local.secret}:DATABASE_URL::" },
      { name = "JWT_SECRET", valueFrom = "${local.secret}:JWT_SECRET::" },
      { name = "ADMIN_PASSWORD", valueFrom = "${local.secret}:ADMIN_PASSWORD::" },
      { name = "SMTP_URL", valueFrom = "${local.secret}:SMTP_URL::" },
    ]
    mountPoints      = [{ sourceVolume = "uploads", containerPath = "/app/uploads" }]
    logConfiguration = local.logcfg["api"]
  }])
}

resource "aws_ecs_task_definition" "web" {
  family                   = "${var.name}-web"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }
  container_definitions = jsonencode([{
    name         = "web"
    image        = "${aws_ecr_repository.app["web"].repository_url}:latest"
    essential    = true
    portMappings = [{ containerPort = 3000, protocol = "tcp" }]
    environment = [
      { name = "API_URL", value = local.api_internal_url },
      { name = "SITE_URL", value = local.site_url },
      { name = "NEXT_PUBLIC_SITE_URL", value = local.site_url },
    ]
    logConfiguration = local.logcfg["web"]
  }])
}

# ---------- Services ----------
resource "aws_ecs_service" "db" {
  name            = "db"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.db.arn
  desired_count   = 1
  launch_type     = "FARGATE"
  # Never run two Postgres containers on the same data: stop the old one before starting the new one.
  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100
  enable_execute_command             = true
  network_configuration {
    subnets          = aws_subnet.public[*].id
    security_groups  = [aws_security_group.db.id]
    assign_public_ip = true # only to pull the image; the security group blocks all inbound except the API
  }
  service_registries {
    registry_arn = aws_service_discovery_service.db.arn
  }
  depends_on = [aws_efs_mount_target.data]
}

resource "aws_ecs_service" "app" {
  for_each                          = { api = aws_ecs_task_definition.api, web = aws_ecs_task_definition.web }
  name                              = each.key
  cluster                           = aws_ecs_cluster.main.id
  task_definition                   = each.value.arn
  desired_count                     = each.key == "api" ? var.api_min : var.web_min
  launch_type                       = "FARGATE"
  health_check_grace_period_seconds = 60
  enable_execute_command            = true
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = aws_subnet.public[*].id
    security_groups  = [aws_security_group.tasks.id]
    assign_public_ip = true
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.app[each.key].arn
    container_name   = each.key
    container_port   = each.key == "api" ? 4000 : 3000
  }
  # GitHub Actions rolls out new images; auto scaling sets the task count.
  lifecycle {
    ignore_changes = [task_definition, desired_count]
  }
  depends_on = [aws_lb_listener.http, aws_efs_mount_target.data]
}

# ---------- Auto scaling ----------
locals {
  scale = { api = [var.api_min, var.api_max], web = [var.web_min, var.web_max] }
}

resource "aws_appautoscaling_target" "app" {
  for_each           = local.scale
  service_namespace  = "ecs"
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.app[each.key].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  min_capacity       = each.value[0]
  max_capacity       = each.value[1]
}

resource "aws_appautoscaling_policy" "cpu" {
  for_each           = aws_appautoscaling_target.app
  name               = "${each.key}-cpu-60"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = each.value.service_namespace
  resource_id        = each.value.resource_id
  scalable_dimension = each.value.scalable_dimension
  target_tracking_scaling_policy_configuration {
    target_value       = 60
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}

resource "aws_appautoscaling_policy" "requests" {
  for_each           = aws_appautoscaling_target.app
  name               = "${each.key}-requests"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = each.value.service_namespace
  resource_id        = each.value.resource_id
  scalable_dimension = each.value.scalable_dimension
  target_tracking_scaling_policy_configuration {
    target_value       = 600 # requests per task per minute
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ALBRequestCountPerTarget"
      resource_label         = "${aws_lb.main.arn_suffix}/${aws_lb_target_group.app[each.key].arn_suffix}"
    }
  }
}
