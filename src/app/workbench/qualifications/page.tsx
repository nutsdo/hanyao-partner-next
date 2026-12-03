"use client";

import { WorkbenchDetails } from "@/components/workbench-details";
import { WorkbenchImagePreview } from "@/components/workbench-image-preview";

import { WorkbenchAttachment } from "@/components/workbench-attachment";

import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";

import { IconDownload, IconEyeOpened, IconFile, IconPlus, IconSearch, IconUpload } from "@douyinfe/semi-icons";
import { Banner, Button, Card, Descriptions, Empty, Form, Image, Input, Modal, Pagination, Select, Space, Tabs, Tag, Typography } from "@douyinfe/semi-ui";
import type { FileItem } from "@douyinfe/semi-ui/lib/es/upload";
import { useEffect, useRef, useState } from "react";
import { WorkspaceLayout, readPartnerResponse } from "@/components/workspace-layout";
import { qualificationStatusText, formatPortalDate, formatPortalDateOnly } from "@/lib/partner-display";
import { uploadCertificate } from "@/lib/partner-upload";
import { PartnerRequestError } from "@/lib/partner-response.mjs";

type Qualification = {
  qualification_id: number;
  qualification_type: string;
  qualification_name: string;
  certificate_no: string;
  issuing_authority: string;
  row_version: number;
  status: string;
  valid_to?: string | null;
  qualification_level?: string;
  issued_at?: string | null;
  valid_from?: string | null;
  review_remark?: string | null;
  reviewed_at?: string | null;
};

type QualificationFields = {
  qualification_type?: string;
  qualification_name: string;
  certificate_no?: string;
  issuing_authority?: string;
  valid_to?: string;
  qualification_level?: string;
  issued_at?: string;
  valid_from?: string;
  certificate_files?: FileItem[];
};


type Document = {
  document_id: number;
  original_name: string;
  mime_type?: string;
};
type RecordAction = "retry" | "edit" | "withdraw";

const qualificationTypeOptions = [
  "营业执照",
  "行业资质证书",
  "许可证",
  "管理体系认证",
  "产品认证",
  "其他",
].map(label => ({ label, value: label }));
const certificateTypes = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx";
const statusColors = { APPROVED: "green", PENDING_REVIEW: "amber", REJECTED: "red" } as const;
const pageSize = 10;
const emptyFiles: FileItem[] = [];

function reviewedAtText(value?: string | null) {
  return formatPortalDate(value, "未提供");
}

const initialFields: QualificationFields = {
  qualification_name: "",
  qualification_level:"",
  issued_at:"",
  valid_from:"",
  certificate_files: emptyFiles,
};

function certificateFormat(document: Document) {
  const mimeType = document.mime_type?.split(";")[0].trim().toLowerCase();
  if (["image/jpeg", "image/png", "image/webp"].includes(mimeType ?? "")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType && mimeType !== "application/octet-stream") return "file";
  const extension = document.original_name.split(".").pop()?.toLowerCase();
  if (["jpg", "jpeg", "png", "webp"].includes(extension ?? "")) return "image";
  return extension === "pdf" ? "pdf" : "file";
}

async function loadQualifications(signal?: AbortSignal) {
  const response = await fetch("/api/partner/qualifications", { cache: "no-store", signal });
  const result = await readPartnerResponse<{ items: Qualification[] }>(response);
  return result.items ?? [];
}


export default function QualificationsPage() {
  const [form] = Form.useForm<QualificationFields>();
  const [items, setItems] = useState<Qualification[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [qualificationDetails,setQualificationDetails]=useState<Qualification|null>(null);
  const [reviewDetails, setReviewDetails] = useState<Qualification | null>(null);
  const [editing, setEditing] = useState<Qualification | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [documents, setDocuments] = useState<Record<number, Document[]>>({});
  const [documentErrors, setDocumentErrors] = useState<Record<number, string>>({});
  const [preview, setPreview] = useState<{ document: Document; url: string } | null>(null);
  const uploadedFileIds = useRef(new WeakMap<File, number>());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState<{ id: number; type: RecordAction } | null>(null);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = loading || saving || action !== null;
  const keyword = query.trim().toLocaleLowerCase();
  const filteredItems = items.filter(item =>
    (statusFilter === "ALL" || item.status === statusFilter) &&
    (!keyword || [item.qualification_name, item.qualification_type, item.certificate_no, item.issuing_authority]
      .some(value => value?.toLocaleLowerCase().includes(keyword)))
  );
  const visibleItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);
  const existingCertificates = editing ? documents[editing.qualification_id] ?? [] : [];
  const formValues = editing ? {
    ...initialFields,
    qualification_type: editing.qualification_type,
    qualification_name: editing.qualification_name,
    certificate_no: editing.certificate_no,
    issuing_authority: editing.issuing_authority,
    valid_to: editing.valid_to ?? undefined,
    qualification_level:editing.qualification_level||"",
    issued_at:editing.issued_at||"",
    valid_from:editing.valid_from||"",
    certificate_files: existingCertificates.map((document): FileItem => ({
      uid: `existing-${document.document_id}`,
      name: document.original_name,
      size: "",
      status: "success",
      url: `/api/partner/qualifications/${editing.qualification_id}/documents/${document.document_id}/stream?preview=1`,
      preview: certificateFormat(document) === "image",
    })),
  } : initialFields;
  const options = editing && !qualificationTypeOptions.some(option => option.value === editing.qualification_type)
    ? [...qualificationTypeOptions, { label: editing.qualification_type, value: editing.qualification_type }]
    : qualificationTypeOptions;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await loadQualifications(controller.signal);
        if (!controller.signal.aborted) setItems(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "加载资质失败");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    items.forEach(item => {
      void refreshDocuments(item.qualification_id, controller.signal).catch(err => {
        if (!controller.signal.aborted) {
          setDocumentErrors(current => ({ ...current, [item.qualification_id]: err instanceof Error ? err.message : "证书加载失败" }));
        }
      });
    });
    return () => controller.abort();
  }, [items]);

  async function refreshDocuments(id: number, signal?: AbortSignal) {
    const response = await fetch(`/api/partner/qualifications/${id}/documents`, { cache: "no-store", signal });
    const result = await readPartnerResponse<{ items: Document[] }>(response);
    if (signal?.aborted) return;
    const attachments = result.items ?? [];
    setDocumentErrors(current => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setDocuments(current => ({ ...current, [id]: attachments }));
  }

  function updateRecord(qualification: Qualification) {
    const id = qualification.qualification_id;
    setItems(current => current.some(item => item.qualification_id === id)
      ? current.map(item => item.qualification_id === id ? qualification : item)
      : [qualification, ...current]);
    setPage(1);
  }

  function openEditor(qualification: Qualification | null) {
    setEditing(qualification);
    setSubmitError("");
    setEditorOpen(true);
  }

  function closeEditor() {
    if (saving) return;
    form.reset();
    setEditorOpen(false);
  }

  function openPreview(document: Document, url: string) {
    const previewURL = new URL(url, window.location.origin);
    if (previewURL.protocol !== "blob:") previewURL.searchParams.set("preview", "1");
    setPreview({ document, url: previewURL.href });
  }

  async function submitQualification(fields: QualificationFields) {
    if (busy) return;
    const { certificate_files, valid_to, ...details } = fields;
    if ((fields.valid_from && valid_to && fields.valid_from > valid_to) || (fields.issued_at && valid_to && fields.issued_at > valid_to)) {
      form.setError("valid_to","签发日期及有效期开始日期不得晚于有效期截止日期");
      return;
    }
    const file = certificate_files?.[0]?.fileInstance;
    const retainedCertificate = existingCertificates.some(document => certificate_files?.some(item => item.uid === `existing-${document.document_id}`));
    if (!file && !retainedCertificate) {
      form.setError("certificate_files", "请选择资质证书");
      return;
    }
    setSaving(true);
    setSubmitError("");
    setNotice("");
    let uploading = false;
    try {
      let fileId = file ? uploadedFileIds.current.get(file) : undefined;
      if (file && fileId === undefined) {
        uploading = true;
        fileId = await uploadCertificate(file);
        uploadedFileIds.current.set(file, fileId);
        uploading = false;
      }

      const path = editing ? `${editing.qualification_id}/resubmit` : "submit-new";
      const response = await fetch(`/api/partner/qualifications/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...details,
          qualification_level:details.qualification_level||"",
          issued_at:details.issued_at||"",
          valid_from:details.valid_from||"",
          valid_to: valid_to || undefined,
          file_id: fileId,
          expected_version: editing?.row_version,
        }),
      });
      const updated = await readPartnerResponse<Qualification>(response);
      updateRecord(updated);
      if (file) {
        uploadedFileIds.current.delete(file);
        setDocuments(current => {
          const next = { ...current };
          delete next[updated.qualification_id];
          return next;
        });
      }
      setNotice(`「${updated.qualification_name}」已提交，当前状态为「${qualificationStatusText(updated.status)}」。`);
      form.reset();
      setEditorOpen(false);
    } catch (err) {
      setSubmitError(`${uploading ? "证书上传失败。" : "提交审核失败。"}${err instanceof Error ? err.message : "请稍后重试。"}`);
      if (err instanceof PartnerRequestError && err.status === 409) {
        await loadQualifications().then(setItems).catch(() => undefined);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordAction(qualification: Qualification, type: RecordAction) {
    if (busy) return;
    const id = qualification.qualification_id;
    setAction({ id, type });
    setError("");
    setNotice("");
    try {
      if (type === "withdraw") {
        const response = await fetch(`/api/partner/qualifications/${id}/withdraw`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expected_version: qualification.row_version }),
        });
        const updated = await readPartnerResponse<Qualification>(response);
        updateRecord(updated);
        setNotice(`「${qualification.qualification_name}」已撤回，可以编辑后重新提交。`);
      } else {
        await refreshDocuments(id);
        if (type === "edit") {
          openEditor(qualification);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败，请稍后重试");
      if (err instanceof PartnerRequestError && err.status === 409) {
        await loadQualifications().then(setItems).catch(() => undefined);
      }
    } finally {
      setAction(null);
    }
  }

  return (
    <WorkspaceLayout title={editorOpen?"证书资质 · "+(editing?"编辑":"新增"):"证书资质"} subtitle="管理企业资质证书、审核状态及有效期。" actions={!editorOpen?<Button type="primary" theme="solid" icon={<IconPlus />} disabled={busy} onClick={()=>openEditor(null)}>新增资质</Button>:undefined}>
      {!editorOpen && <>
      <div className="design-metrics qualification-feedback">{[["资质总数",items.length],["已通过",items.filter(q=>q.status==="APPROVED").length],["审核中",items.filter(q=>q.status==="PENDING_REVIEW").length],["未通过",items.filter(q=>q.status==="REJECTED").length]].map(([label,count])=><div className="workspace-panel" key={label}><Typography.Text type="secondary">{label}</Typography.Text><strong>{loading?"—":count}</strong></div>)}</div>
      <section className="workspace-panel qualification-feedback"><Tabs activeKey={statusFilter} onChange={v=>{setStatusFilter(v);setPage(1);}} tabList={[{itemKey:"ALL",tab:"全部证书"},{itemKey:"APPROVED",tab:"已通过"},{itemKey:"PENDING_REVIEW",tab:"审核中"},{itemKey:"REJECTED",tab:"未通过"},{itemKey:"DRAFT",tab:"草稿"}]}/>
      <div className="workspace-toolbar qualification-toolbar">
        <div className="qualification-toolbar-filters">
          <Select
            aria-label="资质审核状态"
            value={statusFilter}
            onChange={value => { setStatusFilter(String(value)); setPage(1); }}
            style={{ width: 152 }}
            optionList={[
              { label: "全部状态", value: "ALL" },
              { label: "草稿", value: "DRAFT" },
              { label: "待审核", value: "PENDING_REVIEW" },
              { label: "已通过", value: "APPROVED" },
              { label: "未通过", value: "REJECTED" },
            ]}
          />
          <Input
            aria-label="搜索资质证书"
            prefix={<IconSearch />}
            value={query}
            onChange={value => { setQuery(value); setPage(1); }}
            showClear
            placeholder="搜索资质名称、证书编号或发证机构"
            className="qualification-search"
          />
        </div>
      </div></section>
      {error && <Banner className="qualification-feedback" type="danger" fullMode={false} closeIcon={null} description={error} />}
      {notice && <Banner className="qualification-feedback" type="success" fullMode={false} closeIcon={null} description={notice} />}
      {loading ? (
        <Card className="workspace-card workspace-loading"><LoadingState message="正在加载资质…" variant="page" /></Card>
      ) : filteredItems.length === 0 ? (
        <Card className="workspace-card"><Empty title={items.length ? "暂无符合条件的资质" : "尚无资质记录"} /></Card>
      ) : (
        <div className="qualification-grid">
          {visibleItems.map(q => {
            const id = q.qualification_id;
            const editable = q.status === "DRAFT" || q.status === "REJECTED";
            const attachments = documents[id];
            const working = action?.id === id ? action.type : undefined;
            return (
              <Card key={id} className={`workspace-card qualification-record${q.status === "REJECTED" ? " qualification-record-rejected" : ""}`} aria-label={q.qualification_name}>
                <div className="qualification-record-heading">
                  <Typography.Title heading={3}>{q.qualification_name}</Typography.Title>
                  <Button size="small" theme="borderless" onClick={()=>setQualificationDetails(q)}>详情</Button>
                  <Tag shape="circle" color={statusColors[q.status as keyof typeof statusColors] ?? "grey"}>
                    {qualificationStatusText(q.status)}
                  </Tag>
                </div>
                <div className="qualification-record-main">
                  <Descriptions className="qualification-details" align="left" size="small" data={[
                    { key: "资质类型", value: q.qualification_type },
                    { key: "证书编号", value: q.certificate_no || "未填写" },
                    { key: "发证机构", value: <Typography.Text ellipsis={{ showTooltip: true }} style={{ maxWidth: "100%" }}>{q.issuing_authority || "未填写"}</Typography.Text> },
                    { key: "证书到期日", value: formatPortalDateOnly(q.valid_to) },
                  ]} />
                  <div className="qualification-certificates">
                    {documentErrors[id] ? (
                      <Space wrap>
                        <Typography.Text type="danger">{documentErrors[id]}</Typography.Text>
                        <Button theme="borderless" disabled={busy} loading={working === "retry"} onClick={() => void handleRecordAction(q, "retry")}>重试</Button>
                      </Space>
                    ) : attachments === undefined ? <LoadingState message="正在加载证书…" variant="compact" /> : attachments.length === 0 ? (
                      <Typography.Text type="secondary">尚无已关联证书</Typography.Text>
                    ) : attachments.map(document => {
                      const url = `/api/partner/qualifications/${id}/documents/${document.document_id}/stream`;
                      const format = certificateFormat(document);
                      return (
                        <div key={document.document_id} className="qualification-certificate">
                          {format === "file" ? (
                            <div className="qualification-certificate-file-preview" aria-label="此格式不支持在线预览">
                              <IconFile size="extra-large" />
                              <span>文件附件</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="qualification-certificate-preview"
                              aria-label={`预览 ${document.original_name}`}
                              title="点击预览证书"
                              onClick={() => openPreview(document, url)}
                            >
                              {format === "image" ? (
                                <Image
                                  src={`${url}?preview=1`}
                                  alt={document.original_name}
                                  width="100%"
                                  height={96}
                                  imgStyle={{ objectFit: "contain" }}
                                  fallback={<Typography.Text type="secondary">证书图片加载失败</Typography.Text>}
                                  preview={false}
                                />
                              ) : (
                                <span className="qualification-certificate-file-preview">
                                  <IconFile size="extra-large" />
                                  <span>PDF 文件</span>
                                </span>
                              )}
                              <span className="qualification-certificate-preview-hint" aria-hidden="true">
                                <IconEyeOpened />
                              </span>
                            </button>
                          )}
                          <div className="qualification-certificate-info">
                            <Typography.Text ellipsis={{ showTooltip: true }} title={document.original_name}>
                              {document.original_name}
                            </Typography.Text>
                            <LinkButton
                              size="small"
                              theme="borderless"
                              type="tertiary"
                              icon={<IconDownload />}
                              href={url}
                              download={document.original_name}
                              aria-label={`下载 ${document.original_name}`}
                              title={`下载 ${document.original_name}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="qualification-card-footer">
                  {q.status === "REJECTED" ? (
                    <div className="qualification-rejection">
                      <span className="qualification-rejection-label">审核未通过：</span>
                      <span className="qualification-rejection-text" title={q.review_remark?.trim() || "审核方未填写具体原因"}>
                        {q.review_remark?.trim() || "审核方未填写具体原因"}
                      </span>
                      <Button size="small" theme="borderless" type="danger" onClick={() => setReviewDetails(q)}>
                        查看详情
                      </Button>
                    </div>
                  ) : <Typography.Text size="small" type="secondary">
                    {q.status === "APPROVED" ? "审核已通过" : q.status === "PENDING_REVIEW" ? "正在审核中" : q.status === "DRAFT" ? "尚未提交审核" : qualificationStatusText(q.status)}
                  </Typography.Text>}
                  <div className="qualification-card-actions">
                    {editable && (
                      <Button disabled={busy} loading={working === "edit"}
                        onClick={() => void handleRecordAction(q, "edit")}>
                        {q.status === "REJECTED" ? "编辑并重新提交" : "编辑并提交"}
                      </Button>
                    )}
                    {q.status === "PENDING_REVIEW" && (
                      <Button disabled={busy} loading={working === "withdraw"}
                        onClick={() => void handleRecordAction(q, "withdraw")}>
                        撤回审核
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {!loading && filteredItems.length > 0 && (
        <div className="qualification-pagination">
          <Typography.Text type="secondary">共 {filteredItems.length} 条资质记录</Typography.Text>
          {filteredItems.length > pageSize && (
            <Pagination
              currentPage={page}
              pageSize={pageSize}
              total={filteredItems.length}
              showSizeChanger={false}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
      </>}
      <Modal visible={qualificationDetails!==null} title="资质详情" width={640} onCancel={()=>setQualificationDetails(null)} footer={<Button onClick={()=>setQualificationDetails(null)}>关闭</Button>}>
        {qualificationDetails&&<><WorkbenchDetails data={[
          {key:"资质名称",value:qualificationDetails.qualification_name},
          {key:"资质类型",value:qualificationDetails.qualification_type},
          {key:"证书编号",value:qualificationDetails.certificate_no||"—"},
          {key:"发证机构",value:qualificationDetails.issuing_authority||"—"},
          {key:"资质等级",value:qualificationDetails.qualification_level||"—"},
          {key:"签发日期",value:formatPortalDateOnly(qualificationDetails.issued_at,"—")},
          {key:"有效期开始",value:formatPortalDateOnly(qualificationDetails.valid_from,"—")},
          {key:"有效期截止",value:formatPortalDateOnly(qualificationDetails.valid_to,"—")},
          {key:"审核状态",value:qualificationStatusText(qualificationDetails.status)},
          {key:"审核时间",value:reviewedAtText(qualificationDetails.reviewed_at)},
          {key:"审核意见",value:qualificationDetails.review_remark||"—"},
        ]}/>
        <Typography.Title heading={5}>证书附件</Typography.Title>
        {documentErrors[qualificationDetails.qualification_id] ? <Banner type="warning" description={documentErrors[qualificationDetails.qualification_id]}/> : (documents[qualificationDetails.qualification_id]||[]).map(doc=>{
          const url=`/api/partner/qualifications/${qualificationDetails.qualification_id}/documents/${doc.document_id}/stream`;
          return <WorkbenchAttachment key={doc.document_id} name={doc.original_name} mime={doc.mime_type} url={url}/>;
        })}</>}
      </Modal>
      <Modal
        visible={reviewDetails !== null}
        title="审核未通过原因"
        width={520}
        onCancel={() => setReviewDetails(null)}
        footer={<Button type="primary" onClick={() => setReviewDetails(null)}>关闭</Button>}
      >
        {reviewDetails && (
          <div className="qualification-review-detail">
            <Banner type="danger" fullMode={false} closeIcon={null} description={`「${reviewDetails.qualification_name}」审核未通过`} />
            <WorkbenchDetails data={[
              { key: "不通过原因", value: <span className="qualification-review-message">{reviewDetails.review_remark?.trim() || "审核方未填写具体原因，请联系采购方核实。"}</span> },
              { key: "审核时间", value: reviewedAtText(reviewDetails.reviewed_at) },
            ]} />
          </div>
        )}
      </Modal>
      {preview && (certificateFormat(preview.document) === "pdf" ? (
        <Modal
          visible
          title={preview.document.original_name}
          onCancel={() => setPreview(null)}
          footer={<LinkButton href={preview.url} download={preview.document.original_name}>下载证书</LinkButton>}
          width="min(960px, calc(100vw - 32px))"
        >
          <iframe className="qualification-pdf-preview" title={preview.document.original_name} src={preview.url} />
        </Modal>
      ) : (
        <WorkbenchImagePreview src={preview.url} title={preview.document.original_name} onClose={() => setPreview(null)} />
      ))}
      {editorOpen && <section className="workspace-panel">
        <Typography.Title heading={5}>证书信息</Typography.Title>
        <Form<QualificationFields>
          key={editing ? `${editing.qualification_id}:${editing.row_version}` : "new"}
          id="qualification-editor-form"
          form={form}
          initValues={formValues}
          disabled={busy}
          onSubmit={submitQualification}
        >
          <div className="workspace-form-grid"><Form.Select
            field="qualification_type"
            label="资质类型"
            placeholder="请选择资质类型"
            optionList={options}
            rules={[{ required: true, message: "请选择资质类型" }]}
            style={{ width: "100%" }}
          />
          <Form.Input field="qualification_name" label="资质名称" maxLength={200}
            rules={[{ required: true, whitespace: true, message: "请输入资质名称" }]} />
          <Form.Input field="certificate_no" label="证书编号" maxLength={100}
            rules={[{ required: true, whitespace: true, message: "请输入证书编号" }]} />
          <Form.Input field="issuing_authority" label="发证机构" maxLength={200}
            rules={[{ required: true, whitespace: true, message: "请输入发证机构" }]} />
          <Form.Input field="qualification_level" label="资质等级" maxLength={50}/>
          <Form.DatePicker field="issued_at" label="签发日期" format="yyyy-MM-dd" onChangeWithDateFirst={false} showClear style={{width:"100%"}}/>
          <Form.DatePicker field="valid_from" label="有效期开始" format="yyyy-MM-dd" onChangeWithDateFirst={false} showClear style={{width:"100%"}}/>
          <Form.DatePicker
            field="valid_to"
            label="证书到期日"
            format="yyyy-MM-dd"
            onChangeWithDateFirst={false}
            showClear
            rules={[{ required: true, message: "请选择证书到期日" }]}
            style={{ width: "100%" }}
          />
          </div><Form.Upload
            field="certificate_files"
            label={{ text: "资质证书", required: true }}
            action=""
            accept={certificateTypes}
            limit={1}
            showReplace
            uploadTrigger="custom"
            rules={[{ required: true, type: "array", min: 1, message: "请选择资质证书" }]}
            onPreviewClick={file => {
              if (!file.url) return;
              const document = existingCertificates.find(item => file.uid === `existing-${item.document_id}`) ?? {
                document_id: 0,
                original_name: file.name,
                mime_type: file.fileInstance?.type,
              };
              if (certificateFormat(document) !== "file") openPreview(document, file.url);
            }}
            prompt={existingCertificates.length ? "点击文件可预览，点击替换可选择新证书。" : "支持 PDF、图片和 Word 文件。"}
          >
            <Button htmlType="button" icon={<IconUpload />} disabled={busy}>选择证书</Button>
          </Form.Upload>
          {submitError && <Banner type="danger" fullMode={false} closeIcon={null} description={submitError} />}
          <div className="workspace-form-actions">
            <Button htmlType="button" type="tertiary" theme="outline" disabled={saving} onClick={closeEditor}>取消</Button>
            <Button htmlType="submit" type="primary" theme="solid" loading={saving} disabled={busy}>{editing?"重新提交审核":"提交审核"}</Button>
          </div>
        </Form>
      </section>}
    </WorkspaceLayout>
  );
}
