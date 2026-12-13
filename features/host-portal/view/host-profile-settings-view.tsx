import type { HostProfileViewModel } from "../view-model/use-host-profile-view-model";
import { cn } from "@/lib/utils";

const HEADING = "text-[14.5px] font-medium text-[#333134]";

export function ProfileEditor({ editor }: { editor: NonNullable<HostProfileViewModel["profileForm"]> }) {
  return (
    <section aria-label="Edit profile" className="mb-6 rounded-2xl bg-white p-5 shadow-[inset_0_0_0_1px_#E7E7E7]">
      {editor.error && <p role="alert" className="mb-4 text-sm text-[#F5032D]">{editor.error}</p>}
      {editor.loading ? (
        <p role="status" className="text-sm text-[#6F6B72]">Loading profile…</p>
      ) : (
        <div className="flex flex-col gap-4">
          {editor.fields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1.5 text-[13px] font-medium text-[#333134]">
              {field.label}
              {field.multiline ? (
                <textarea
                  aria-label={field.label}
                  value={field.value}
                  disabled={editor.saving || !!editor.error}
                  onChange={(event) => editor.onChange(field.key, event.target.value)}
                  rows={5}
                  className="min-h-28 rounded-xl px-3 py-2.5 font-normal shadow-[inset_0_0_0_1px_#D9D9D9] outline-none focus:shadow-[inset_0_0_0_2px_#333134] disabled:bg-[#F4F2EE]"
                />
              ) : (
                <input
                  aria-label={field.label}
                  value={field.value}
                  disabled={editor.saving || !!editor.error}
                  onChange={(event) => editor.onChange(field.key, event.target.value)}
                  className="h-11 rounded-xl px-3 font-normal shadow-[inset_0_0_0_1px_#D9D9D9] outline-none focus:shadow-[inset_0_0_0_2px_#333134] disabled:bg-[#F4F2EE]"
                />
              )}
            </label>
          ))}
          {(editor.fields.some((field) => field.key === "languages" || field.key === "specialities")) && (
            <p className="-mt-2 text-xs text-[#8A858D]">Separate languages and specialities with commas.</p>
          )}
          <div>
            <button
              type="button"
              onClick={editor.onSave}
              disabled={editor.saving || editor.loading || !!editor.error}
              className="h-10 cursor-pointer rounded-full bg-[#F5032D] px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {editor.saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function VerificationSection({ verification }: { verification: NonNullable<HostProfileViewModel["verification"]> }) {
  const statusLabel = verification.status
    ? verification.status[0].toUpperCase() + verification.status.slice(1)
    : "Not submitted";
  const canEdit = verification.status !== "approved";

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[inset_0_0_0_1px_#E7E7E7]">
      {verification.error && <p role="alert" className="mb-4 text-sm text-[#F5032D]">{verification.error}</p>}
      {verification.loading ? (
        <p role="status" className="text-sm text-[#6F6B72]">Loading verification status…</p>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <h3 className="text-[14.5px] font-medium text-[#333134]">Verification status</h3>
            <span className="rounded-full bg-[#F4F2EE] px-3 py-1 text-xs font-medium text-[#55515A]">{statusLabel}</span>
            {verification.submittedOn && <span className="text-xs text-[#8A858D]">Submitted {verification.submittedOn}</span>}
          </div>
          {verification.notes && (
            <div className="mb-5 rounded-xl bg-[#FDF7EB] p-4">
              <h4 className="mb-1 text-[13px] font-medium text-[#333134]">Reviewer notes</h4>
              <p className="text-[13px] leading-[1.55] text-[#6F6B72]">{verification.notes}</p>
            </div>
          )}
          {canEdit && (
            <div className="flex flex-col gap-4 border-t border-[#F0F0F0] pt-5">
              <h3 className="text-[14.5px] font-medium text-[#333134]">
                {verification.status === "rejected" ? "Resubmit your details" : verification.status === "pending" ? "Update your details" : "Submit your details"}
              </h3>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#333134]">
                Document type
                <input
                  aria-label="Document type"
                  value={verification.documentType}
                  disabled={verification.saving}
                  onChange={(event) => verification.onDocumentTypeChange(event.target.value)}
                  placeholder="Passport, national ID, driver licence…"
                  className="h-11 rounded-xl px-3 font-normal shadow-[inset_0_0_0_1px_#D9D9D9] outline-none focus:shadow-[inset_0_0_0_2px_#333134]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#333134]">
                Document number
                <input
                  aria-label="Document number"
                  value={verification.documentNumber}
                  disabled={verification.saving}
                  onChange={(event) => verification.onDocumentNumberChange(event.target.value)}
                  className="h-11 rounded-xl px-3 font-normal shadow-[inset_0_0_0_1px_#D9D9D9] outline-none focus:shadow-[inset_0_0_0_2px_#333134]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#333134]">
                Photo or scan of the document
                <input
                  type="file"
                  aria-label="Photo or scan of the document"
                  accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif"
                  disabled={verification.saving || verification.uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) verification.onDocumentFile(file);
                    event.target.value = "";
                  }}
                  className="text-[13px] font-normal text-[#6F6B72] file:mr-3 file:h-9 file:cursor-pointer file:rounded-full file:border-0 file:bg-[#F4F2EE] file:px-4 file:text-[13px] file:font-medium file:text-[#333134]"
                />
              </label>
              {verification.uploading && <p role="status" className="-mt-2 text-xs text-[#6F6B72]">Uploading…</p>}
              {verification.documentFile && !verification.uploading && (
                <p role="status" className="-mt-2 text-xs text-[#6F6B72]">{verification.documentFile} is ready to send.</p>
              )}
              <p className="-mt-2 text-xs text-[#8A858D]">Send the number, a photo or both. PDF or image, up to 10 MB. It&apos;s sent securely for review.</p>
              {verification.formError && <p role="alert" className="text-sm text-[#F5032D]">{verification.formError}</p>}
              <div>
                <button
                  type="button"
                  onClick={verification.onSubmit}
                  disabled={!verification.canSubmit}
                  className="h-10 cursor-pointer rounded-full bg-[#F5032D] px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verification.saving ? "Submitting…" : verification.status === "rejected" ? "Resubmit for review" : "Submit for review"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function DangerCard({ danger }: { danger: NonNullable<HostProfileViewModel["danger"]> }) {
  return (
    <section className="mt-[26px] rounded-2xl bg-[#FEF2F3] p-5 shadow-[inset_0_0_0_1px_#FACDD3]">
      <h3 className={cn(HEADING, "mb-2")}>Close your account</h3>
      <p className="mb-4 text-[13px] leading-[1.6] text-pretty text-[#6F6B72]">{danger.text}</p>
      <button
        type="button"
        onClick={danger.onStart}
        className="h-10 cursor-pointer rounded-full bg-white px-4 text-[13px] font-medium text-[#F5032D] shadow-[inset_0_0_0_1px_#FACDD3]"
      >
        Start closing my account
      </button>
    </section>
  );
}
