import { tableCardArt } from "../lib/brand-assets";

export default function QRArtwork({ tableNumber, codeImage }: { tableNumber: number; codeImage?: string }) {
  return <div className="qr-artwork">
    <img className="qr-artwork-template" src={tableCardArt} alt="" aria-hidden="true" width={2400} height={1792} decoding="async" />
    <span className="qr-artwork-table">MASA {String(tableNumber).padStart(2, "0")}</span>
    {codeImage ? <img className="qr-artwork-code" src={codeImage} alt={`Masa ${tableNumber} müşteri bildirim QR kodu`} width={360} height={360} /> : <span className="qr-artwork-pending">Hazırlanıyor…</span>}
  </div>;
}
