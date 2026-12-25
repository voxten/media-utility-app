import { beforeEach, describe, expect, it } from "vitest";
import { useTransferStore } from "./transfer";

const initial = useTransferStore.getState();

beforeEach(() => useTransferStore.setState(initial, true));

describe("transfer store", () => {
  it("opens the dialog with a single path or a list, ignoring empty entries", () => {
    useTransferStore.getState().openModal("C:\\a.png", "image_tools");
    expect(useTransferStore.getState()).toMatchObject({ isModalOpen: true, modalFiles: ["C:\\a.png"], sourceToolId: "image_tools" });

    useTransferStore.getState().openModal(["", "C:\\b.png"]);
    expect(useTransferStore.getState().modalFiles).toEqual(["C:\\b.png"]);
  });

  it("does not open for nothing", () => {
    useTransferStore.getState().openModal([]);
    expect(useTransferStore.getState().isModalOpen).toBe(false);
  });

  it("keeps the files while closing so the exit animation has content", () => {
    useTransferStore.getState().openModal("C:\\a.png");
    useTransferStore.getState().closeModal();
    expect(useTransferStore.getState()).toMatchObject({ isModalOpen: false, modalFiles: ["C:\\a.png"] });
  });

  it("hands a transfer only to its target tool, once", () => {
    const store = useTransferStore.getState();
    store.openModal("C:\\a.png", "image_tools");
    store.sendToTool("upscale", ["C:\\a.png"], "batch");

    expect(useTransferStore.getState().isModalOpen).toBe(false);
    expect(useTransferStore.getState().consumeTransfer("image_tools")).toBeNull();

    const payload = useTransferStore.getState().consumeTransfer("upscale");
    expect(payload).toMatchObject({ files: ["C:\\a.png"], sourceToolId: "image_tools", targetToolId: "upscale", targetSubTab: "batch" });
    expect(useTransferStore.getState().consumeTransfer("upscale")).toBeNull();
  });
});
