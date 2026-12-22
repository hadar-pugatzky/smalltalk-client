# Alerts: design

**Why:** the user picks alert rules; when a message matches one, they want to see it, see why, and tick it off.

**Flow:** apps → Watson → DB + Rabbit → alert service (matches the rules) → notification in our DB → server `/alert` → client.
The matching is the alert service's. The server follows `inner-api-reference.md` for `/alert` and `/alert-rule`, except for the additions below.

## Pages (bell above the star, centered column like the saved searches)
- **Received** (the "Folders" idea, picked from `docs/ideas/alert-ideas-by-alert.html`): the alert names in a list on the right, like
  folders in email, each with how many are not seen; "all" on top. Next to it the chosen folder's messages, a line each: tick, the alert's name
  (in "all" only), user, app, chat, the message with the words marked, time. A click opens the message at the side, with 5 before and 5 after and a
  link to the chat; up / down move between alerts, Escape closes. "Seen all" marks what is listed, and the tick can be taken back.
  On top: a search by sender or rule name, and "only what I have not seen". The titles above the messages sort by
  each of them but the message. The folder and the sort are in the URL (`af`, `as`).
- **Managing:** every rule the user created, is an editor of or is alerted by, as cards with a titled column each: name, app,
  who created it, when, an on/off switch and the actions. The creator and the editors change it, the creator deletes it, the
  others see it as read-only text with a "view only" notice. The conditions and who it is sent to are in the form, a page in place of the list (a back link,
  no popup) with the complex search's conditions and buttons. Both tabs share one width (1280px).
- **Add / edit:** name, app, the complex-search conditions, mail, more people to alert, people with edit permission.

## Beyond the API reference (the real alert service has to support these)
- `is_active` on a rule, set with an optional `isActive` in `PUT /alert-rule/edit`. The alert service must skip rules that are off.
- `PUT /alert-rule/edit` also updates `query`.
- `POST /alert/markReaden` takes an optional `isReaden`; `false` marks the alert unread again.
- Editors, not only the creator, may use `edit`.

## What the API does not allow yet
| Wanted | The API | In the app |
| --- | --- | --- |
| Send to iJump | `is_send_ijump` is on the rule, no endpoint sets it | switch shown, disabled |
| Send to Splunk | no field | switch shown, disabled |
| Which message matched | a notification has the rule name and the chat only | found from the rule's conditions and the alert's time |

Mock data: `alert_notifications` and `alert_rules` in the local `smalltalk` DB.
