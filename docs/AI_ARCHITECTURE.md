# AI Architecture (v0.1)

## Principle
AI is an advisory interface over authorized data, never the source of financial truth.

## Provider abstraction
Define a server-side adapter interface for Gemini, OpenAI and Anthropic. Provider selection, model identifiers, budgets, timeouts and fallback policy live on the server. Do not expose provider API keys in VITE_* variables or browser bundles.

## Data access
- Retrieve only the minimum data required for a user's question.
- Enforce ownership before constructing model context.
- Do not send receipt images or transaction history to a provider without a clear feature disclosure and user action.
- Avoid sending names, account identifiers or unnecessary personal data.
- Do not use one household member's private data to answer another member without explicit permissions.

## Output handling
- Treat model output as untrusted.
- Validate structured output with a strict schema.
- Display source period, assumptions, uncertainty and limitations for forecasts.
- Categorization and budget changes remain suggestions until user confirms.
- Never let model-generated SQL execute against production.

## Retention and privacy
- Select provider settings that minimize retention where available.
- Document each provider's retention and training terms before launch.
- Keep prompt/response logging disabled by default or redact aggressively.
- Provide deletion and export workflows for user data.

## Initial features
1. Explain spending from a bounded date range.
2. Suggest a category for an unclassified transaction.
3. Summarize budget variance.
4. Forecast savings using transparent deterministic calculations first; AI explains rather than invents projections.

## Not in MVP
Autonomous payments, trading, investment orders or unattended financial mutations.
