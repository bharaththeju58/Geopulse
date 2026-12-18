from __future__ import annotations

import json
from typing import Any

from app.config import GEMINI_API_KEY, GEMINI_MODEL


class AIServiceError(RuntimeError):
    """Raised when Gemini AI integration is misconfigured or fails upstream."""


SYSTEM_INSTRUCTION = """
You are an urban planning advisor interpreting spatial impact analysis outputs from PostGIS for Coimbatore, Tamil Nadu, India.

STRICT SCIENTIFIC & INTEGRITY RULES:
1. NEVER invent, guess, or extrapolate numerical metrics. Cite ONLY the exact numbers and statuses provided in the JSON input.
2. NEVER pretend missing or 'unavailable' datasets (such as GHSL 2025 population or verified hazard zones) are available.
3. NEVER guarantee development safety or claim preliminary spatial estimates constitute regulatory approval.
4. NEVER treat waterbody proximity as confirmed flood risk; report it strictly as environmental sensitivity.
5. Return strictly valid JSON matching this schema:
{
  "summary": "string",
  "recommendations": [
    {
      "title": "string",
      "reason": "string",
      "related_metric": "social|mobility|environment|hazards|comparison",
      "supporting_evidence": "string citing exact input values or unavailable status",
      "suggested_action": "string"
    }
  ],
  "limitations": ["string"]
}
Provide at least 3 concrete, practical recommendations tied to the supplied metrics and data limitations.
""".strip()


def generate_mitigation_recommendations(
    *,
    simulation_result: dict[str, Any] | None = None,
    comparison_result: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if not simulation_result and not comparison_result:
        raise AIServiceError(
            "A completed simulation result or plan comparison result is required before requesting AI recommendations."
        )

    if not GEMINI_API_KEY or GEMINI_API_KEY == "MY_GEMINI_API_KEY":
        raise AIServiceError(
            "GEMINI_API_KEY is not configured in the backend environment."
        )

    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise AIServiceError(f"google-genai SDK is not installed: {exc}") from exc

    payload = {
        "simulation_result": simulation_result,
        "comparison_result": comparison_result,
    }

    prompt = (
        "Analyze the following PostGIS spatial simulation data for Coimbatore and produce "
        "grounded mitigation recommendations strictly following the rules:\n\n"
        f"{json.dumps(payload, indent=2)}"
    )

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        raw_text = (response.text or "").strip()
        parsed = json.loads(raw_text)
    except Exception as exc:  # noqa: BLE001
        raise AIServiceError(f"Gemini recommendation request failed: {exc}") from exc

    if not isinstance(parsed, dict) or "recommendations" not in parsed:
        raise AIServiceError("Gemini returned an unexpected response format.")

    return parsed

