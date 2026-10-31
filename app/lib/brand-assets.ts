import note from "../../frontend/assets/avlu-note.jpg";
import inbox from "../../frontend/assets/avlu-empty-inbox.jpg";
import card from "../../frontend/assets/avlu-table-card.jpg";

// Vite emits a URL; the retained Next reference resolves static image metadata.
const url = (asset: string | { src: string }) => typeof asset === "string" ? asset : asset.src;
export const noteArt = url(note);
export const emptyInboxArt = url(inbox);
export const tableCardArt = url(card);
