import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/client'
import { ApiError, errorKey } from '../../api/problems'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Row, Section, buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import { ME_KEY } from '../identity/queries'
import { SETTINGS_KEY } from './queries'

function fileName(disposition: string | null): string {
  return /filename="?([^";]+)"?/.exec(disposition ?? '')?.[1] ?? 'skill-tree-export.json'
}

export function DataSection() {
  const t = useT()
  const qc = useQueryClient()
  const [exportError, setExportError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function exportData() {
    setExportError(null)
    try {
      const { data, error, response } = await api.GET('/api/v1/me/export', { parseAs: 'blob' })
      if (error !== undefined) throw new ApiError(error)
      const url = URL.createObjectURL(data as Blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName(response.headers.get('Content-Disposition'))
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setExportError(t(errorKey(e)))
    }
  }

  async function deleteAccount() {
    setBusy(true)
    setDeleteError(null)
    try {
      const { error } = await api.DELETE('/api/v1/me')
      if (error !== undefined) throw new ApiError(error)
      qc.removeQueries({ queryKey: SETTINGS_KEY })
      qc.setQueryData(ME_KEY, null)
    } catch (e) {
      setDeleteError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  function closeDialog() {
    setConfirming(false)
    setDeleteError(null)
  }

  return (
    <Section title={t('data.title')}>
      <Row>
        <button type="button" className={`${buttonClass} w-full`} onClick={() => void exportData()}>
          {t('data.export')}
        </button>
      </Row>
      {exportError && (
        <p role="alert" className="text-danger px-4 py-2">
          {exportError}
        </p>
      )}
      <Row>
        <button type="button" className={`${buttonClass} text-danger w-full`} onClick={() => setConfirming(true)}>
          {t('data.delete')}
        </button>
      </Row>
      {confirming && (
        <ConfirmDialog
          title={t('data.deleteTitle')}
          body={t('data.deleteBody')}
          confirmLabel={t('data.deleteConfirm')}
          cancelLabel={t('common.cancel')}
          busy={busy}
          error={deleteError}
          onConfirm={() => void deleteAccount()}
          onCancel={closeDialog}
        />
      )}
    </Section>
  )
}
