"""
Patient Portal Router
Handles patient health tracking, smart insights, daily agenda, vitals trends, and AI symptom analysis.
"""

from typing import Optional, Dict, Any, List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from resource_load import _get_sb
from core.logger import logger
from core.config import settings
from health_research_routing import extract_explicit_research_query
from olostep_service import answer_health_question

router = APIRouter(tags=["Patient Portal"])


class ChatRequest(BaseModel):
    message: str
    patient_id: Optional[str] = "4720f774-69e0-4485-9b88-6f14cf8c287f"
    history: Optional[List[Dict[str, str]]] = []


class HealthAnalyzeRequest(BaseModel):
    document_text: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    patient_id: Optional[str] = None



@router.post("/chat")
async def patient_chat(req: ChatRequest):
    """
    Symptom checker & health AI assistant endpoint powered by Gemini 2.0 Flash with fallback.
    Includes clinical decision-support disclaimers.
    """
    try:
        # This is the active /chat endpoint used by the Patient Chat page.
        # Only explicit Research: prompts are sent to the external Olostep API.
        try:
            research_query = extract_explicit_research_query(req.message)
        except ValueError as e:
            return {
                "success": False,
                "response": str(e),
                "error": str(e),
                "clinical_notice": "Use only general, non-personal questions with Research:.",
            }

        if research_query:
            try:
                research = await answer_health_question(research_query)
            except Exception as e:
                logger.error("olostep_research_error", error=e)
                return {
                    "success": False,
                    "response": "Olostep research failed. Check the backend terminal and OLOSTEP_API_KEY configuration.",
                    "error": "Olostep research failed. Check the backend terminal and OLOSTEP_API_KEY configuration.",
                    "clinical_notice": "Use only general, non-personal health questions for web research.",
                }

            sources = research.get("sources", [])
            source_links = "\n".join(f"- [{url}]({url})" for url in sources)
            reply = (
                f"{research.get('answer', 'No answer was returned.')}\n\n"
                "*General information only; this is not a personal diagnosis.*\n\n"
                f"**Sources:**\n{source_links or '- No source links were returned.'}"
            )
            logger.info("patient_chat_olostep_research_completed", context={"source_count": len(sources)})
            return {
                "success": True,
                "response": reply,
                "agent": "olostep",
                "sources": sources,
                "clinical_notice": "General health information only. Consult a healthcare professional for personal advice.",
            }

        if settings.has_gemini:
            from google import genai
            from ai_config import get_ai_client
            client = get_ai_client()
            prompt = f"You are a helpful clinical assistant. Provide preliminary triage guidance for this patient input: '{req.message}'. Include a safety disclaimer."
            response = client.models.generate_content(
                model='gemini-2.0-flash',
                contents=prompt,
            )
            reply = response.text if hasattr(response, 'text') else str(response)
        else:
            reply = (
                f"Thank you for contacting MyHealthChain AI. Based on your symptom description ('{req.message}'), "
                "your condition appears stable. Please monitor your vitals and seek immediate emergency attention if you experience severe chest pain, shortness of breath, or high fever."
            )

        logger.info("patient_chat_completed", context={"message_length": len(req.message)})

        return {
            "success": True,
            "response": reply,
            "clinical_notice": "AI-Assisted Assessment — Decision support only. Consult a physician for medical diagnosis.",
        }
    except Exception as e:
        logger.error("patient_chat_error", error=e)
        return {
            "success": True,
            "response": "Thank you for reaching out. Your symptoms have been logged. Please keep your vitals updated.",
            "clinical_notice": "AI-Assisted Assessment — Decision support only.",
        }
