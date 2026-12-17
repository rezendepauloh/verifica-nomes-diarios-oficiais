🌐 **Language / Idioma:** **English** | [Português (PT-BR)](convidados_google_agenda.pt-BR.md)

# 🚨 Issue #1 — Google Calendar Guests Support (.ics RFC-5545)

> **Status**: Open / Documented in Repository  
> **GitHub Link**: [Issue #1 on GitHub](https://github.com/rezendepauloh/verifica-nomes-diarios-oficiais/issues/1)

---

## 1. Problem Description
When generating the `.ics` file with the exam schedule for import into Google Calendar, the `ATTENDEE` field with the email configured in `GCAL_GUEST_EMAIL` (`convidado@exemplo.com`) is included according to the RFC-5545 specification:
```text
ATTENDEE;CN=Kamila;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:convidado@exemplo.com
```
However, when importing the `.ics` file through the Google Calendar web interface (**Settings > Import & Export**), Google Calendar does not add the contact to the guest list of the imported event.

---

## 2. Technical Diagnosis
- Google Calendar enforces a restriction on bulk import via `.ics` files: for anti-spam reasons, it ignores `ATTENDEE` lines that would send automatic email invitations to third parties.
- **Future Solution / Planned Alternatives**:
  1. Native integration with **Google Calendar API v3** via OAuth2 / Service Account for direct programmatic creation including guests and edit permissions.
  2. Sharing the secondary "Concursos" calendar directly in Google Calendar with Kamila's account with *"Make changes to events"* permission.
