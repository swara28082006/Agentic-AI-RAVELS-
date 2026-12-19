"""Small Olostep wrapper for sourced, general health information."""
import asyncio
import json
import os
from typing import Any, Dict, List

from olostep import Olostep


async def answer_health_question(question: str) -> Dict[str, Any]:
    api_key = os.getenv("OLOSTEP_API_KEY")
    if not api_key:
        raise RuntimeError("Olostep is not configured. Add OLOSTEP_API_KEY to backend/.env and restart the backend.")

    prompt = (
        "Answer this general health information question using current, reliable public sources. "
        "Prioritize recognized public health agencies and medical institutions such as WHO, CDC, NHS, NIH, "
        "or national health ministries. Do not diagnose a person, recommend a personalized treatment, "
        "or invent facts. If reliable information is unavailable, say so. Keep the answer concise.\n\n"
        f"Question: {question}"
    )

    client = Olostep(api_key=api_key)
    response = await asyncio.to_thread(client.answers.create, task=prompt)

    response_result = getattr(response, "result", None)
    answer = getattr(response, "answer", None)
    if not answer and isinstance(response_result, dict):
        answer = response_result.get("answer") or response_result.get("result") or response_result.get("json_content")
    if not answer and response_result is not None:
        answer = getattr(response_result, "answer", None) or getattr(response_result, "json_content", None)
    if not answer:
        answer = getattr(response, "json_content", None) or response_result
    if isinstance(answer, dict):
        answer = answer.get("answer") or answer.get("result") or str(answer)
    if isinstance(answer, str) and answer.lstrip().startswith("{"):
        try:
            parsed = json.loads(answer)
            if isinstance(parsed, dict):
                answer = parsed.get("answer") or parsed.get("result") or answer
        except json.JSONDecodeError:
            pass
    if not answer:
        answer = "Olostep returned no answer. Please try again."

    raw_sources = getattr(response, "sources", None)
    if not raw_sources and isinstance(response_result, dict):
        raw_sources = response_result.get("sources")
    if not raw_sources and response_result is not None:
        raw_sources = getattr(response_result, "sources", None)
    raw_sources = raw_sources or []
    sources: List[str] = [str(source) for source in raw_sources if source]
    return {"answer": str(answer), "sources": sources}
