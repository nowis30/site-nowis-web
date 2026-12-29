# NOWIS VR — Meta Horizon release preparation

The Meta-specific catalogue lives at `/vr/meta/index.html`; the existing public lounge at `/vr` is unchanged. The separate release intentionally starts with six NOWIS titles and does not include the wider branded arcade catalogue, the video library or the AI assistant. Review rights and device compatibility before adding anything else.

## Browser WebXR feature submissions

- Project: **Riposte VR**
- Direct experience: `https://riposte-nowis.nowismorin.chatgpt.site/quest`
- Publisher: Creation NOWIS, Canada
- Developer contact: publisher's approved business email (entered in Meta's form).
- Price: free
- Short description: `Play a virtual drum kit on a concert stage in an original WebXR rhythm game.`
- Long description: `Take the drummer's seat in Riposte VR, an original free rhythm game by NOWIS. Play an eight-instrument virtual drum kit with Meta Quest controllers, follow timed cues and perform on a concert stage. Choose trigger pedals or a stick-played kick drum. The VR chart never requires more than two simultaneous strikes. Choose a song and difficulty and aim for a new high score.`
- Hand tracking: no; the current concert uses tracked motion controllers.
- IWSDK: no; the game currently uses Three.js and WebXR.
- Banner (2560 × 1440 JPEG, based on the existing concert preview): `/vr/meta/riposte-banner.jpg`
- The submitted project URL must open the single Riposte game, not the general NOWIS homepage or a game collection.
- Official form: https://fb.me/ntp

### Smash 50 VR

- Project: **Smash 50 VR**
- Direct experience: `https://nowis.store/jeux/smash-50`
- Publisher: Creation NOWIS, Canada
- Price: free (guest play available)
- Short description: `Play free 3D table tennis in VR against 50 opponents.`
- Long description: `Smash 50 VR is an original free table tennis game by NOWIS. Pick up your paddle with Meta Quest motion controllers, practice your shots, challenge 50 opponents and advance through 15 tournaments. Choose realistic or assisted physics and enjoy a playful arcade mode. Start from the game's own VR menu.`
- Hand tracking: no; supported play uses tracked motion controllers.
- IWSDK: no; the game uses Three.js and WebXR.
- Banner (2560 × 1440 JPEG, illustrative promotional art based on the existing game artwork): `/vr/meta/smash-50-banner.jpg`
- Review the game in a physical Quest before release; the browser submissions do not guarantee selection or Horizon Store listing approval.

## Meta Horizon Store configuration

| Field | Intended value |
|---|---|
| App title | NOWIS VR |
| Package ID (proposed, verify availability first) | `store.nowis.vr` |
| Hosted manifest | `https://nowis.store/vr/meta/manifest.webmanifest` |
| Start URL | `https://nowis.store/vr/meta/index.html` |
| App mode | immersive WebXR |
| Price | free |
| Horizon Billing | disabled |
| Initial category | Games / Entertainment, subject to dashboard options |
| Summary (EN) | A free collection of original NOWIS arcade experiences for VR. |
| Summary (FR) | Une collection gratuite de créations originales NOWIS pour la réalité virtuelle. |
| Privacy policy | https://nowis.store/confidentialite |

### Remaining packaging and release steps

1. Create and verify the publisher's Meta Horizon developer account, then create the Store app in the Developer Dashboard. The publisher owns and controls this account.
2. Deploy and validate the HTTPS manifest and launch page. Verify original games and all third-party asset licenses. Keep the narrower initial release until the wider catalogue passes this review.
3. On a machine with supported Node.js, install the official CLI: `npm install --global @meta-quest/bubblewrap-cli`. Initialize a separate Android project with `bubblewrap init --manifest=https://nowis.store/vr/meta/manifest.webmanifest --metaquest`. Select immersive mode, the unique package ID and no Horizon Billing.
4. Create a release signing key in a secure location. Never commit the private keystore, passwords or secrets. Preserve the same signing certificate for future updates.
5. Obtain the real SHA-256 certificate fingerprint; append a new, matching statement for `store.nowis.vr` to the existing public `/.well-known/assetlinks.json` without removing other apps. Do not fabricate a fingerprint. Verify the public HTTPS response before installing the package.
6. Follow Meta's current Gradle SDK requirements and build the signed APK: `bubblewrap build`. Test the actual APK on a developer-mode Quest headset with ADB. Confirm an immersive start, controls, an obvious exit, original-game navigation, comfort, offline/connection failure behavior, and stable resource use. Some catalogue titles open their existing standalone game in the browser.
7. Upload the signed APK, store listing assets and privacy information in the Dashboard. Complete Meta's review requirements and submit only after device validation.

Official documentation: https://developers.meta.com/vr/documentation/web/pwa-packaging/ and https://developers.meta.com/vr/documentation/web/browser-new-tab/.
