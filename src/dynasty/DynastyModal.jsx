import ModalOverlay from "../components/modals/ModalOverlay";

export default function DynastyModal({ title, children, maxWidth = 560, onClose, canClose = true }) {
  const titleId = `dynasty-dialog-${title.replace(/\W+/g, "-").toLowerCase()}`;

  return (
    <ModalOverlay
      ariaLabel={title}
      onBackdropClick={canClose ? onClose : undefined}
      onCancel={canClose ? onClose : undefined}
    >
      <section
        className="card modalCard dynastyModalCard"
        style={{ "--dialog-width": `${maxWidth}px` }}
        aria-labelledby={titleId}
      >
        <header className="dynastyModalHeader">
          <p className="pageHeaderContext dynastyModalContext">Dynasty Management</p>
          <h2 id={titleId}>{title}</h2>
          {canClose ? (
            <button type="button" className="modalIconClose dynastyModalClose" onClick={onClose} aria-label="Close modal" />
          ) : null}
        </header>
        <div className="dynastyModalContent">{children}</div>
      </section>
    </ModalOverlay>
  );
}
