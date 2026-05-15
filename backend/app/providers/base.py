from collections.abc import AsyncIterator
from dataclasses import dataclass


@dataclass(frozen=True)
class ProviderMessage:
    role: str
    content: str


class LLMProvider:
    async def stream_chat(
        self,
        messages: list[ProviderMessage],
        system_prompt: str,
    ) -> AsyncIterator[str]:
        raise NotImplementedError

    async def embed(self, texts: list[str]) -> list[list[float]]:
        raise NotImplementedError
