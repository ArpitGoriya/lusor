# DoorDash sign-in and guest gates

Checked on Android and on iPhone. The iPhone app was DoorDash 8.48.0. Match controls by label, not position.

## The signed-out screen

When no one is signed in, DoorDash opens on a sign-in screen on both Android and iPhone. From top to bottom it holds:
- a phone number field with a +1 country code dropdown,
- "Use email instead",
- Continue,
- Continue with Google, Continue with Facebook and Continue with Apple,
- Search Nearby at the bottom.

There is no button labeled "Browse as guest". Search Nearby is the only path that skips sign-in.

## Search Nearby failures

Search Nearby may fail without signing in. The failure looks different on each platform.

On Android the app shows a blank white screen with a red loading spinner. It stayed that way for about 20 seconds, with no tabs, address bar or search box.

On iPhone a bottom sheet titled "Whoops" opens with the message "The data couldn't be read because it isn't in the correct format." and an OK button.

## What to do

1. Tap Search Nearby once.
2. On Android, wait up to 20 seconds for the home screen. On iPhone, read the sheet. If the Whoops sheet opens, tap OK.
3. If the home screen has not loaded, stop and tell the person that DoorDash needs them to sign in.

Don't tap Search Nearby again and again. Never type a phone number, email, code or password, and never pick a sign-in option yourself.
