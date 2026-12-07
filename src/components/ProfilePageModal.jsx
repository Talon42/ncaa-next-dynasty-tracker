import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

export default function ProfilePageModal({ children, title }) {
  const dialog = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function close() {
    navigate(-1);
  }

  function closeOnBackdrop(event) {
    if (event.target !== dialog.current) return;
    const bounds = dialog.current.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      close();
    }
  }

  return (
    <dialog className="profilePageModal" ref={dialog} aria-label={title}
      onCancel={(event) => { event.preventDefault(); close(); }} onClick={closeOnBackdrop}>
      <div className="profilePageModalToolbar">
        <button type="button" className="modalIconClose profilePageModalClose" onClick={close} aria-label="Close profile" />
      </div>
      <div className="profilePageModalContent">{children}</div>
    </dialog>
  );
}
