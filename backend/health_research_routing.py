"""Explicit opt-in routing for public health research through Olostep."""
import re
from typing import Optional


def extract_explicit_research_query(message: str) -> Optional[str]:
    """Return text after `Research:`; otherwise leave normal chat routing alone."""
    text = (message or "").strip()
    match = re.match(r"^research\s*:\s*(.+)$", text, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        return None

    query = match.group(1).strip()
    if not query:
        raise ValueError("Add a general, non-personal health question after 'Research:'.")
    if re.search(r"\b(my|mine|i have|i am|i'm|i take|i use|patient record|patient id)\b", query, re.IGNORECASE):
        raise ValueError("For privacy, Olostep research only accepts general questions. Remove personal details and try again.")
    return query
