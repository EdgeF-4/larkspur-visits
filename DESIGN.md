# Design: the street

The app holds the codes to people's front doors. So the report is a street of them: one door per flaw, standing open as wide as the flaw is severe, and shut after the fix.

- **The picture is rendered, not drawn:** `report/street/street.py` builds it in Blender from the ratings. Change a rating and the build stops until the street is rendered again.
- **Ground:** dusk brick `#231a1c`, text `#f5eee6`, quiet text `#c6b6b1`.
- **Light from an open hall** `#ffb469` means open. **The lamp of a locked keypad** `#8fd9ae` means closed. Brass `#e9bd62` is for door numbers. No other colour carries meaning.
- **Type:** Besley, a Clarendon like the ones on street signs and shop fronts, for headings and door numbers. Cabin for reading. Fira Mono only for requests, answers and code.
- **Codes are shown as keys**, in the app and in the report, so the leaked code is the same object in both.
- **Each finding carries its own door,** before and after, cut from the same picture.
- **Motion:** one moment, the doors shutting one by one. With reduced motion, or without scripts, the street stands open and the switch changes it at once.
- **Phone:** the street scrolls sideways at double size. **Print:** both streets, one above the other.
