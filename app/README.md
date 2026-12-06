# Ambara mobile app (Flutter)

The Ambara shop for Android and iOS. It uses the same API as the website
(`/api/...`) and the same look: indigo night, zari gold, rani pink, with the
Italiana, Jost and Tiro Devanagari fonts. There is no admin in the app; the
admin stays on the website at `/admin`.

## What it does

- Home: hero with slow zoom and parallax, shop by craft, the couture edit,
  bridal salon, the Jodi edit carousel, manifesto, promises, story, newsletter.
- Shop: search, category chips (Bridal, Sarees, Lehengas, Kurta sets, Men, Kids,
  Pairs) and sorting by price.
- Product: shared-element photo, size picker, add to bag, related pieces.
- Bag: quantity, swipe to remove with undo, synced with the account bag.
- Checkout: saved or new delivery address, separate billing address,
  cash on delivery or Razorpay (when the admin turns it on), currency.
- Account: sign in, create account, forgot password (email link), orders with a
  live tracking timeline and cancel, saved addresses, profile and password,
  currency, help pages from the CMS.

## Languages

English, Dutch and French. The app starts in the phone's language (English
if it is something else) and can be switched with the globe button on the
home screen and sign-in screen, or under Account → Language. All texts live in
`lib/i18n.dart`, keyed by the English text. Shop texts from the admin (home
page copy, help pages, product tags) are translated while they still match
the text in that file; product names, descriptions and anything edited later
in the admin show as written. The Hindi touches (अम्बर, Namaste,
Dhanyavaad) stay in every language.

## Run it

```bash
cd app
flutter pub get
flutter run                     # local Docker stack on this Mac
```

By default the app talks to the local Docker site: `http://localhost:8080` on
the iOS simulator and `http://10.0.2.2:8080` on the Android emulator. For a
build against the live site, pass its address:

```bash
flutter build apk --release --dart-define=BASE_URL=https://ambara.netlify.app
flutter build ipa --release --dart-define=BASE_URL=https://ambara.netlify.app
```

The base URL is the website (not the API host) because product photos are
served and resized by the website's image optimiser at `/_next/image`, and the
website proxies `/api` to the API.
