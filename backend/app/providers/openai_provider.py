import hashlib
import math
from collections.abc import AsyncIterator

from openai import AsyncOpenAI

from app.core.config import settings
from app.providers.base import LLMProvider, ProviderMessage


class OpenAICompatibleProvider(LLMProvider):
    def __init__(self) -> None:
        self.client = AsyncOpenAI(api_key=settings.openai_api_key, base_url=settings.openai_base_url)

    async def stream_chat(
        self,
        messages: list[ProviderMessage],
        system_prompt: str,
    ) -> AsyncIterator[str]:
        stream = await self.client.chat.completions.create(
            model=settings.openai_model,
            temperature=settings.llm_temperature,
            stream=True,
            messages=[
                {"role": "system", "content": system_prompt},
                *[{"role": item.role, "content": item.content} for item in messages],
            ],
        )
        async for event in stream:
            token = event.choices[0].delta.content if event.choices else None
            if token:
                yield token

    async def embed(self, texts: list[str]) -> list[list[float]]:
        response = await self.client.embeddings.create(
            model=settings.openai_embedding_model,
            input=texts,
        )
        return [item.embedding for item in response.data]


class LocalFallbackProvider(LLMProvider):
    """Deterministic fallback for development when no provider key is configured."""

    async def stream_chat(
        self,
        messages: list[ProviderMessage],
        system_prompt: str,
    ) -> AsyncIterator[str]:
        last_user = next((msg.content for msg in reversed(messages) if msg.role == "user"), "")
        has_docs = "Retrieved document excerpts" in system_prompt
        response = (
            "I am running in local fallback mode because no OPENAI_API_KEY is configured. "
            f"You said: {last_user.strip()}"
        )
        if has_docs:
            response += " I also found local document context; configure a model for grounded synthesis."
        for token in response.split(" "):
            yield token + " "

    async def embed(self, texts: list[str]) -> list[list[float]]:
        return [_hash_embedding(text) for text in texts]


def _hash_embedding(text: str, dimensions: int = 384) -> list[float]:
    vector = [0.0] * dimensions
    words = [word.strip().lower() for word in text.split() if word.strip()]
    for word in words:
        digest = hashlib.sha256(word.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % dimensions
        vector[index] += 1.0
    norm = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [value / norm for value in vector]


def get_provider() -> LLMProvider:
    if settings.openai_api_key:
        return OpenAICompatibleProvider()
    return LocalFallbackProvider()
