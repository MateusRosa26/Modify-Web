import React, { useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useOrderInvoice } from '@hooks/seller/use-order-invoice';
import { supabase } from '@lib/supabase';
import { AlertModal } from '@components/common/AlertModal';
import { FiX, FiUpload, FiFile, FiTrash2, FiDownload, FiEye } from 'react-icons/fi';
import s from './InvoiceUploadModal.module.css';

interface InvoiceUploadModalProps {
  orderId: string;
  orderNumber: string;
  isOpen: boolean;
  onClose: () => void;
  /** Chamado após o upload da NF-e ser concluído com sucesso (ex.: enviar email ao comprador, comprar etiqueta). */
  onUploadSuccess?: (orderId: string, invoice?: { file_url: string; file_name: string; file_path: string }) => void | Promise<void>;
}

export const InvoiceUploadModal: React.FC<InvoiceUploadModalProps> = ({
  orderId,
  orderNumber,
  isOpen,
  onClose,
  onUploadSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [removeConfirm, setRemoveConfirm] = useState<string | null>(null); // invoiceId pendente de remoção
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [pdfViewer, setPdfViewer] = useState<{ url: string | null; fileName: string } | null>(null);

  const {
    invoices,
    isLoading,
    uploadInvoice,
    removeInvoice,
    isUploading,
    isRemoving,
    uploadProgress,
    uploadError,
  } = useOrderInvoice(orderId, {
    onUploadSuccess: async (oId, invoice) => {
      setUploadSuccess(true);
      if (onUploadSuccess) await onUploadSuccess(oId, invoice);
    }
  });

  const closePdfViewer = useCallback(() => {
    setPdfViewer(prev => {
      if (prev?.url?.startsWith('blob:')) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  if (!isOpen) return null;

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError(null);
    if (file.type !== 'application/pdf') {
      setFileError('Apenas arquivos PDF são permitidos.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError('O arquivo é muito grande. Tamanho máximo: 10MB.');
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = () => {
    if (!selectedFile) return;
    uploadInvoice(selectedFile);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemove = (invoiceId: string) => {
    setRemoveConfirm(invoiceId);
  };

  const getSignedUrl = async (filePath: string): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from('order-invoices')
      .createSignedUrl(filePath, 300); // 5 minutos de validade
    if (error || !data?.signedUrl) {
      console.error('Erro ao gerar URL assinada para NF-e:', error);
      return null;
    }
    return data.signedUrl;
  };

  const handleView = async (filePath: string, fileName: string) => {
    setPdfViewer({ url: null, fileName });
    const signedUrl = await getSignedUrl(filePath);
    if (!signedUrl) {
      setPdfViewer(null);
      return;
    }
    try {
      const res = await fetch(signedUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('Falha ao carregar o PDF');
      const buffer = await res.arrayBuffer();
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      setPdfViewer({ url: blobUrl, fileName });
    } catch (e) {
      console.error('Erro ao carregar NF-e para visualização:', e);
      setPdfViewer(null);
    }
  };

  const handleDownload = async (filePath: string, fileName: string) => {
    const url = await getSignedUrl(filePath);
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const uploadSuccessModal = uploadSuccess ? createPortal(
    <AlertModal
      isOpen={uploadSuccess}
      type="success"
      title="NF-e anexada com sucesso!"
      message="A nota fiscal foi anexada ao pedido. O comprador poderá visualizá-la nos detalhes do pedido."
      onClose={() => setUploadSuccess(false)}
      buttonText="OK"
    />,
    document.body
  ) : null;

  const removeConfirmModal = removeConfirm ? createPortal(
    <AlertModal
      isOpen={!!removeConfirm}
      type="warning"
      title="Remover NF-e?"
      message="Tem certeza que deseja remover esta NF-e? Esta ação não poderá ser desfeita. Se a etiqueta já foi comprada com base nesta NF-e, você precisará anexar uma nova."
      onClose={() => setRemoveConfirm(null)}
      buttonText="Remover"
      onAction={() => {
        if (removeConfirm) removeInvoice(removeConfirm);
        setRemoveConfirm(null);
      }}
      secondaryButtonText="Cancelar"
      onSecondaryAction={() => setRemoveConfirm(null)}
    />,
    document.body
  ) : null;

  const pdfViewerModal = pdfViewer ? createPortal(
    <div
      className={s['invoice-pdf-viewer-overlay']}
      onMouseDown={(e) => { if (e.target === e.currentTarget) closePdfViewer(); }}
    >
      <div
        className={s['invoice-pdf-viewer-content']}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={s['invoice-pdf-viewer-header']}>
          <h3>NF-e — {pdfViewer.fileName}</h3>
          <button type="button" className={s['invoice-pdf-viewer-close']} onClick={closePdfViewer}>×</button>
        </div>
        <div className={s['invoice-pdf-viewer-body']}>
          <div className={s['invoice-pdf-viewer-embed']}>
            {pdfViewer.url === null ? (
              <div className={s['invoice-pdf-viewer-loading']}>
                Carregando PDF...
              </div>
            ) : (
              <>
                <object
                  data={pdfViewer.url}
                  type="application/pdf"
                  title={`NF-e — ${pdfViewer.fileName}`}
                  className={s['invoice-pdf-viewer-iframe']}
                >
                  <p className={s['invoice-pdf-viewer-fallback']}>
                    Não foi possível exibir o PDF aqui.{' '}
                    <a href={pdfViewer.url} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a> ou{' '}
                    <a href={pdfViewer.url} download={pdfViewer.fileName}>baixar</a>.
                  </p>
                </object>
                <div className={s['invoice-pdf-viewer-actions']}>
                  <a href={pdfViewer.url} target="_blank" rel="noopener noreferrer" className={s['btn-invoice-pdf-open']}>
                    Abrir em nova aba
                  </a>
                  <a href={pdfViewer.url} download={pdfViewer.fileName} className={s['btn-invoice-pdf-download']}>
                    Baixar PDF
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  const modalNode = (
    <div className={s['invoice-modal-overlay']} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={s['invoice-modal-content']} onMouseDown={(e) => e.stopPropagation()}>
        <div className={s['invoice-modal-header']}>
          <h2>Anexar NF-e - Pedido #{orderNumber}</h2>
          <button className={s['invoice-modal-close']} onClick={onClose}>
            <FiX />
          </button>
        </div>

        <div className={s['invoice-modal-body']}>
          {/* Seção de Upload */}
          <div className={s['invoice-upload-section']}>
            <h3>Enviar Nova NF-e</h3>
            <div className={s['invoice-upload-area']}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileSelect}
                className={s['invoice-file-input']}
                id="invoice-file-input"
                disabled={isUploading}
              />
              <label htmlFor="invoice-file-input" className={s['invoice-file-label']}>
                <FiUpload className={s['upload-icon']} />
                <span>
                  {selectedFile ? selectedFile.name : 'Selecione um arquivo PDF'}
                </span>
              </label>

              {selectedFile && (
                <div className={s['invoice-file-info']}>
                  <FiFile />
                  <span>{selectedFile.name}</span>
                  <span className={s['file-size']}>({formatFileSize(selectedFile.size)})</span>
                  <button
                    className={s['btn-remove-file']}
                    onClick={() => {
                      setSelectedFile(null);
                      setFileError(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    <FiX />
                  </button>
                </div>
              )}

              {fileError && <div className={s['invoice-error']}>{fileError}</div>}
              {uploadError && (
                <div className={s['invoice-error']}>
                  {uploadError instanceof Error ? uploadError.message : 'Erro ao fazer upload'}
                </div>
              )}

              {isUploading && (
                <div className={s['invoice-upload-progress']}>
                  <div className={s['progress-bar']}>
                    <div
                      className={s['progress-fill']}
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span>Enviando... {uploadProgress}%</span>
                </div>
              )}

              <button
                className={s['btn-upload-invoice']}
                onClick={handleUpload}
                disabled={!selectedFile || isUploading}
              >
                {isUploading ? 'Enviando...' : 'Enviar NF-e'}
              </button>
            </div>
          </div>

          {/* Lista de NF-Es Anexadas */}
          <div className={s['invoice-list-section']}>
            <h3>NF-e Anexadas ({invoices.length})</h3>
            {isLoading ? (
              <div className={s['invoice-loading']}>Carregando...</div>
            ) : invoices.length === 0 ? (
              <div className={s['invoice-empty']}>
                <FiFile />
                <p>Nenhuma NF-e anexada ainda.</p>
              </div>
            ) : (
              <div className={s['invoice-list']}>
                {invoices.map((invoice) => (
                  <div key={invoice.id} className={s['invoice-item']}>
                    <div className={s['invoice-item-info']}>
                      <FiFile className={s['invoice-icon']} />
                      <div className={s['invoice-details']}>
                        <span className={s['invoice-name']}>{invoice.file_name}</span>
                        <span className={s['invoice-meta']}>
                          {formatFileSize(invoice.file_size)} •{' '}
                          {new Date(invoice.uploaded_at).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                    <div className={s['invoice-item-actions']}>
                      <button
                        className={s['btn-action-icon']}
                        onClick={() => handleView(invoice.file_path, invoice.file_name)}
                        title="Visualizar"
                      >
                        <FiEye />
                      </button>
                      <button
                        className={s['btn-action-icon']}
                        onClick={() => handleDownload(invoice.file_path, invoice.file_name)}
                        title="Baixar"
                      >
                        <FiDownload />
                      </button>
                      <button
                        className={`${s['btn-action-icon']} ${s['btn-danger']}`}
                        onClick={() => handleRemove(invoice.id)}
                        disabled={isRemoving}
                        title="Remover"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={s['invoice-modal-footer']}>
          <button className={s['btn-close-modal']} onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {createPortal(modalNode, document.body)}
      {pdfViewerModal}
      {removeConfirmModal}
      {uploadSuccessModal}
    </>
  );
};

