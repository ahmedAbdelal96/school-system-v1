# Student 360 Frontend Development Notes

Use `@/components/ui/date-picker` for finance dates and pass values as strict `YYYY-MM-DD` strings. Do not use native date inputs in finance forms. Keep mutation buttons disabled while a request is pending and surface API validation messages without exposing internal database identifiers as user-facing business data.

The current Student 360 finance API supports an editable invoice due date and adjustment effective date. Payment and waiver dates are assigned by the backend until their contracts are explicitly extended.
