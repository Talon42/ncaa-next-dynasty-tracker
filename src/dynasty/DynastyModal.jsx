import ModalOverlay from "../components/modals/ModalOverlay";

export default function DynastyModal({ title, children, maxWidth = 560, onClose, canClose = true }) {
  return (
    <ModalOverlay onBackdropClick={canClose ? onClose : undefined}>
      <div className="card modalCard" style={{ width: "100%", maxWidth }}>
        <div className="modalHeader">
          <span aria-hidden="true" />
          <h2>{title}</h2>
          {canClose ? <button type="button" className="modalIconClose" onClick={onClose} aria-label="Close modal" /> : <span />}
        </div>
        <div style={{ marginTop: 4 }}>{children}</div>
      </div>
    </ModalOverlay>
  );
}
