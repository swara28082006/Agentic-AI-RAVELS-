import os
import json
import html
import requests

def format_e164_phone(phone: str) -> str:
    if not phone or not str(phone).strip():
        raise ValueError("A destination phone number is required.")
    raw = str(phone).strip()
    digits = "".join(c for c in raw if c.isdigit())
    if raw.startswith("00"):
        digits = digits[2:]
    if digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    if len(digits) == 10:
        return "+91" + digits
    if len(digits) == 12 and digits.startswith("91"):
        return "+" + digits
    if 8 <= len(digits) <= 15 and not digits.startswith("0"):
        return "+" + digits
    raise ValueError("Enter a valid phone number, preferably with country code (for example, +91...).")

class OutboundCallService:
    def __init__(self):
        # ElevenLabs conversational AI credentials
        self.elevenlabs_api_key = (
            os.getenv("ELEVENLABS_CALL_API_KEY")
            or os.getenv("ELEVENLABS_API_KEY")
        )
        self.elevenlabs_agent_id = (
            os.getenv("ELEVENLABS_CALL_AGENT_ID")
            or os.getenv("VITE_ELEVENLABS_AGENT_ID")
            or os.getenv("ELEVENLABS_AGENT_ID")
        )
        self.elevenlabs_phone_id = os.getenv("VITE_ELEVENLABS_PHONE_ID") or os.getenv("ELEVENLABS_PHONE_ID")

        # Twilio credentials fallback
        self.twilio_account_sid = os.getenv("TWILIO_ACCOUNT_SID")
        self.twilio_auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        self.twilio_phone_number = os.getenv("TWILIO_PHONE_NUMBER")

    def initiate_call(self, to_number: str, patient_info: dict):
        """
        Initiates an outbound call using ElevenLabs conversational AI, 
        falling back to Twilio direct voice or demo mode if external carrier rules apply.
        """
        # Ensure it has standard E.164 formatting (+91 for 10-digit Indian numbers)
        clean_number = str(to_number).strip()
        digits_only = "".join(filter(str.isdigit, clean_number))
        if clean_number.startswith("+91"):
            pass
        elif digits_only.startswith("91") and len(digits_only) == 12:
            clean_number = "+" + digits_only
        elif len(digits_only) == 10:
            clean_number = "+91" + digits_only
        elif not clean_number.startswith("+"):
            clean_number = "+" + clean_number.lstrip("0")

        # Serialize patient context into a dictionary to pass as a dynamic variable to ElevenLabs
        try:
            context_str = json.dumps(patient_info)
        except Exception:
            context_str = str(patient_info)

        patient_name = patient_info.get("patient_name", "Patient")
        meds = ", ".join(patient_info.get("current_medicines", [])) or "your prescribed medications"
        elevenlabs_error = None

        # Refresh credentials dynamically if missing at startup
        el_key = self.elevenlabs_api_key or os.getenv("ELEVENLABS_CALL_API_KEY") or os.getenv("ELEVENLABS_API_KEY")
        el_agent = self.elevenlabs_agent_id or os.getenv("ELEVENLABS_CALL_AGENT_ID") or os.getenv("VITE_ELEVENLABS_AGENT_ID") or os.getenv("ELEVENLABS_AGENT_ID")
        el_phone = self.elevenlabs_phone_id or os.getenv("VITE_ELEVENLABS_PHONE_ID") or os.getenv("ELEVENLABS_PHONE_ID")

        # 1. Primary: Try ElevenLabs Conversational AI Medicine Ordering Assistant
        if el_key and el_agent and el_phone:
            try:
                url = "https://api.elevenlabs.io/v1/convai/twilio/outbound-call"
                headers = {
                    "xi-api-key": el_key,
                    "Content-Type": "application/json"
                }
                first_msg = (
                    f"Hello {patient_name}, this is your MyHealthChain Medicine Ordering Assistant. "
                    f"I can help you reorder {meds}, check delivery, or answer general questions. "
                    f"Which medicines would you like to order today?"
                )
                data = {
                    "agent_id": el_agent,
                    "agent_phone_number_id": el_phone,
                    "to_number": clean_number,
                    "conversation_initiation_client_data": {
                        "dynamic_variables": {
                            "patient_info": context_str,
                            "patient_name": str(patient_name),
                            "current_medicines": str(meds),
                            "assistant_role": "medicine_ordering_assistant",
                        },
                        "conversation_config_override": {
                            "agent": {
                                "first_message": first_msg,
                            }
                        },
                    }
                }
                print(f"📞 Attempting ElevenLabs Medicine Ordering call to {clean_number}...")
                response = requests.post(url, headers=headers, json=data, timeout=12)
                if response.status_code == 200:
                    res_data = response.json()
                    conv_id = res_data.get("conversation_id", "ElevenLabs-Call-Initiated")
                    print(f"✅ ElevenLabs Call Placed Successfully! Conv ID: {conv_id}")
                    return {"call_id": conv_id, "provider": "elevenlabs"}
                else:
                    elevenlabs_error = f"HTTP {response.status_code}: {response.text[:220]}"
                    print(f"⚠️ ElevenLabs returned {elevenlabs_error}")
            except Exception as e:
                elevenlabs_error = str(e)
                print(f"⚠️ ElevenLabs outbound call attempt failed: {e}")
        else:
            missing = []
            if not el_key:
                missing.append("ELEVENLABS_API_KEY")
            if not el_agent:
                missing.append("ELEVENLABS_AGENT_ID")
            if not el_phone:
                missing.append("ELEVENLABS_PHONE_ID")
            elevenlabs_error = f"Missing ElevenLabs config: {', '.join(missing)}"

        # 2. Secondary: Direct Twilio Medicine Ordering Assistant (interactive keypad flow)
        tw_sid = self.twilio_account_sid or os.getenv("TWILIO_ACCOUNT_SID")
        tw_token = self.twilio_auth_token or os.getenv("TWILIO_AUTH_TOKEN")
        tw_phone = self.twilio_phone_number or os.getenv("TWILIO_PHONE_NUMBER")
        if tw_sid and tw_token and tw_phone:
            try:
                safe_name = html.escape(str(patient_name))
                safe_meds = html.escape(str(meds))
                tw_url = f"https://api.twilio.com/2010-04-01/Accounts/{tw_sid}/Calls.json"
                twiml = (
                    f"<Response>"
                    f"<Say voice='Polly.Aditi'>Hello {safe_name}. This is your MyHealthChain Medicine Ordering Assistant. "
                    f"We see your active medicines: {safe_meds}.</Say>"
                    f"<Gather numDigits='1' timeout='6'>"
                    f"<Say voice='Polly.Aditi'>To request a quick refill order, press 1. "
                    f"To update your order on WhatsApp or the patient portal, press 2. "
                    f"Or stay on the line to repeat these options.</Say>"
                    f"</Gather>"
                    f"<Say voice='Polly.Aditi'>Thank you. Your MyHealthChain pharmacy assistant has noted your request. "
                    f"You can also complete your medicine order anytime in the My Medicines section of your portal. Take care.</Say>"
                    f"</Response>"
                )
                print(f"📞 Attempting direct Twilio Medicine Ordering call to {clean_number}...")
                resp = requests.post(
                    tw_url,
                    auth=(tw_sid, tw_token),
                    data={
                        "To": clean_number,
                        "From": tw_phone,
                        "Twiml": twiml
                    },
                    timeout=12
                )
                if resp.status_code in (200, 201):
                    res_data = resp.json()
                    call_sid = res_data.get("sid", "Twilio-Call-Initiated")
                    print(f"✅ Twilio Call Placed Successfully! Call SID: {call_sid}")
                    return {
                        "call_id": call_sid,
                        "provider": "twilio",
                        "fallback_reason": elevenlabs_error,
                    }
                else:
                    print(f"⚠️ Twilio API returned status {resp.status_code}: {resp.text}")
            except Exception as e:
                print(f"⚠️ Twilio call attempt failed: {e}")

        raise RuntimeError(
            "No live call was placed. Configure ElevenLabs API key, agent ID, and phone number ID, "
            "or valid Twilio account credentials and phone number. Check backend logs for provider errors."
        )

