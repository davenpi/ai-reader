import os
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from openai import OpenAI
from pydantic import BaseModel

load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if not OPENAI_API_KEY:
    print("Warning: OPENAI_API_KEY is not set. /chat will return 500 until you set it.")

client = OpenAI(api_key=OPENAI_API_KEY)

app = FastAPI()

# Allow the browser extension and local pages to call us
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten later if you want
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve static files (UI)
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def root():
    index_path = os.path.join(STATIC_DIR, "index.html")
    return FileResponse(index_path)


class ChatMessage(BaseModel):
    role: str
    content: str


class Selection(BaseModel):
    text: str
    page: Optional[int] = None


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    selection: Selection


@app.post("/chat")
def chat(req: ChatRequest):
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY not configured")
    selection_str = f"(p.{req.selection.page}) " if req.selection.page else ""
    sys = (
        "You are a helpful reading assistant. Prefer answers grounded in the provided selection "
        "and add page-style hints like [p.X] when page is known."
    )
    msgs = [
        {"role": "system", "content": sys},
        {"role": "user", "content": f"Selection {selection_str}{req.selection.text}"},
        *[m.model_dump() for m in req.messages],
    ]
    try:
        resp = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=msgs,
            temperature=0.2,
        )
        answer = resp.choices[0].message.content
        return {"reply": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
