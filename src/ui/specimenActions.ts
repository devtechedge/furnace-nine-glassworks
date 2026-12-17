import { buildShareUrl, serializeSpecimen, type Specimen } from "../simulation/specimen";
import { useHotshop } from "../state/store";
import { copyText, downloadText, slugify } from "./download";

/** Share the public URL of a finished specimen, copying it and confirming. */
export async function shareSpecimen(specimen: Specimen): Promise<void> {
  const store = useHotshop.getState();
  const url = buildShareUrl(specimen, window.location.origin, window.location.pathname);
  const ok = await copyText(url);
  if (ok) store.pushToast("Share link copied. Anyone who opens it gets this piece on their shelf.", "good");
  else store.pushToast("Could not reach the clipboard. Use Export JSON instead.", "warn");
}

/** Download one specimen as a validated JSON document. */
export function exportSpecimen(specimen: Specimen): void {
  downloadText(`${slugify(specimen.name)}.json`, serializeSpecimen(specimen), "application/json");
  useHotshop.getState().pushToast(`Exported ${specimen.name}.`, "good");
}
