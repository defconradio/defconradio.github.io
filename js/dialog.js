/**
 * Shared helpers for switching between modal <dialog> windows triggered from
 * the fixed footer bar. Clicking the backdrop directly over another dialog's
 * footer trigger switches windows without bouncing focus back to the old one.
 */

export function createDialogCoordinator() {
  let suppressFocusReturn = false;

  function openDialog(dialog, button) {
    button.setAttribute('aria-expanded', 'true');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeDialog(dialog, button) {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    button.setAttribute('aria-expanded', 'false');
    if (!suppressFocusReturn) button.focus();
  }

  function closeWithoutFocusReturn(dialog, button) {
    suppressFocusReturn = true;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    button.setAttribute('aria-expanded', 'false');
    suppressFocusReturn = false;
  }

  function switchTo(fromDialog, fromButton, targetButton) {
    closeWithoutFocusReturn(fromDialog, fromButton);
    if (targetButton) targetButton.click();
  }

  function isBackdropClick(dialog, event) {
    const rect = dialog.getBoundingClientRect();
    return (
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    );
  }

  function insideRect(event, el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
  }

  return {
    openDialog,
    closeDialog,
    closeWithoutFocusReturn,
    switchTo,
    isBackdropClick,
    insideRect,
  };
}
