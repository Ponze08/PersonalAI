from typing import Any

from app.core.config import settings


class ChromaVectorStore:
    def __init__(self) -> None:
        import chromadb

        client = chromadb.PersistentClient(path=settings.chroma_path)
        self.collection = client.get_or_create_collection(name="personal_ai_documents")

    def add(
        self,
        ids: list[str],
        texts: list[str],
        embeddings: list[list[float]],
        metadatas: list[dict[str, Any]],
    ) -> None:
        if not ids:
            return
        self.collection.upsert(ids=ids, documents=texts, embeddings=embeddings, metadatas=metadatas)

    def query(self, embedding: list[float], limit: int = 5) -> list[dict[str, Any]]:
        result = self.collection.query(query_embeddings=[embedding], n_results=limit)
        items: list[dict[str, Any]] = []
        ids = result.get("ids", [[]])[0]
        docs = result.get("documents", [[]])[0]
        metadatas = result.get("metadatas", [[]])[0]
        distances = result.get("distances", [[]])[0]
        for index, embedding_id in enumerate(ids):
            metadata = metadatas[index] or {}
            items.append(
                {
                    "embedding_id": embedding_id,
                    "content": docs[index],
                    "metadata": metadata,
                    "distance": distances[index] if index < len(distances) else None,
                }
            )
        return items

    def delete(self, ids: list[str]) -> None:
        if ids:
            self.collection.delete(ids=ids)

    def clear(self) -> None:
        all_ids = self.collection.get().get("ids", [])
        if all_ids:
            self.collection.delete(ids=all_ids)
