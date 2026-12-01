import { PhotoKeepAlive } from "../../book/PhotoKeepAlive";
import { PrintOrder } from "../../print/PrintOrder";

export default function CafePrintPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-2 sm:px-6">
      <PhotoKeepAlive />
      <h1 className="text-center font-display text-2xl font-semibold text-[#5b3a29] sm:text-3xl">Send to print</h1>
      <PrintOrder />
    </div>
  );
}
