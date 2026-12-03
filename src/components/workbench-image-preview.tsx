"use client";

import { useEffect } from "react";
import { ImagePreview } from "@douyinfe/semi-ui";

export function WorkbenchImagePreview({ src, title, onClose }: {
  src: string;
  title: string;
  onClose: () => void;
}) {
  useEffect(() => {
    // Semi can measure the portal before it has layout on the first open.
    // Let the native viewer recalculate its default fit after the portal is mounted.
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    return () => cancelAnimationFrame(frame);
  }, [src]);

  return <ImagePreview
    key={src}
    visible
    src={src}
    previewTitle={title}
    disableDownload
    onClose={onClose}
  />;
}
