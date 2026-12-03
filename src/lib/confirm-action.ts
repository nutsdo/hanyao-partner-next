"use client";

import { Modal } from "@douyinfe/semi-ui";

export function confirmAction(content: string, title = "确认操作"): Promise<boolean> {
  return new Promise(resolve => {
    Modal.confirm({
      title,
      content,
      okText: "确认",
      cancelText: "取消",
      maskClosable: false,
      onOk: () => { resolve(true); },
      onCancel: () => { resolve(false); },
    });
  });
}
