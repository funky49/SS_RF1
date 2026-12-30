import test from "node:test";
import assert from "node:assert/strict";
import { AudioEngine } from "../src/utils/audioEngine.ts";

function device( partial: { deviceId: string; label: string }): MediaDeviceInfo {
  return {
    deviceId: partial.deviceId,
    groupId: "",
    kind: "audioinput",
    label: partial.label,
    toJSON() { return this; },
  } as MediaDeviceInfo;
}

test("pickBestDevice prefers a labeled USB input over default/communications", () => {
  const engine = new AudioEngine();
  const id = engine.pickBestDevice([
    device({ deviceId: "default", label: "Default - Built-in Microphone" }),
    device({ deviceId: "comm", label: "Communications Headset" }),
    device({ deviceId: "usb-1", label: "USB Audio Device" }),
    device({ deviceId: "front", label: "Front Microphone" }),
  ]);
  assert.equal(id, "usb-1");
});

test("pickBestDevice returns empty when no inputs exist", () => {
  const engine = new AudioEngine();
  assert.equal(engine.pickBestDevice([]), "");
});
