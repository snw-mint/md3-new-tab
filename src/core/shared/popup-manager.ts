export interface ClosePopupsOptions {
  keepSidebar?: boolean;
}

export function closeAllPopups(exceptId?: string, options?: ClosePopupsOptions): void {
  if (exceptId !== 'launcherPopup') {
    document.getElementById('launcherPopup')?.classList.remove('active');
  }

  if (exceptId !== 'engineDropdown') {
    document.getElementById('engineDropdown')?.classList.remove('active');
  }

  if (exceptId !== 'suggestionsContainer') {
    document.getElementById('suggestionsContainer')?.classList.remove('active');
  }

  if (exceptId !== 'shortcuts') {
    document.querySelectorAll('.shortcut-dropdown.active').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.add-card-wrapper.active').forEach((el) => el.classList.remove('active'));
  }

  if (exceptId !== 'md3-custom-select-popup') {
    document.getElementById('md3-custom-select-popup')?.classList.remove('active');
    document.querySelectorAll('.md3-select-trigger.popup-open').forEach((el) => el.classList.remove('popup-open'));
  }

  if (exceptId !== 'cityAutocompletePopup') {
    document.getElementById('cityAutocompletePopup')?.classList.remove('active');
  }

  if (exceptId !== 'customColorModal') {
    document.getElementById('customColorModal')?.classList.remove('active');
    document.getElementById('colorPickerOverlay')?.classList.remove('active');
  }

  if (!options?.keepSidebar && exceptId !== 'settingsSidebar') {
    document.body.classList.remove('sidebar-open');
  }
}
