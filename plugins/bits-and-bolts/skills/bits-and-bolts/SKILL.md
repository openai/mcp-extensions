---
name: bits-and-bolts
description: Browse, inspect, and pick reusable CAD parts with the Bits & Bolts plugin.
---

# Bits & Bolts

Use the Parts Library to browse CAD models and the registered file viewer to inspect them. Call `cad.pickFile` only when the user explicitly asks to pick, choose, or select a CAD file.

Call `cad.createPart` only when the user explicitly asks to create a new part and the conversation gives no design details. “Create a part” qualifies. “Make a bracket” already specifies a part, so skip the form. Continue in this chat with the user’s chosen action. Stop if they cancel or decline.
