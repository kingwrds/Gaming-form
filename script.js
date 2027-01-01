const form = document.querySelector("#signup-form");
const signupView = document.querySelector("#signup-view");
const successView = document.querySelector("#signup-success");

if (form && signupView && successView) {
	const fieldOrder = ["callsign", "email", "password", "confirm-password", "terms"];
	const fields = Object.fromEntries(fieldOrder.map((id) => [id, document.getElementById(id)]));
	const states = Object.fromEntries(fieldOrder.map((id) => [id, { checked: false }]));
	const errors = Object.fromEntries(fieldOrder.map((id) => [id, document.getElementById(`${id}-error`)]));
	const statusRows = Object.fromEntries(
		fieldOrder.map((id) => {
			const row = document.querySelector(`[data-status-field="${id}"]`);
			return [id, {
				status: row?.querySelector(".operator-status"),
				fault: row?.querySelector(".operator-fault"),
			}];
		}),
	);
	const callsignReadout = document.querySelector("#operator-callsign");
	const progressReadout = document.querySelector("#operator-progress");
	const announcement = document.querySelector("#form-announcement");
	const submitButton = document.querySelector("#submit-button");
	const submitLabel = submitButton?.querySelector(".submit-label");
	const loadingLabel = submitButton?.querySelector(".submit-loading");
	const strengthMeter = document.querySelector("#password-strength-meter");
	const strengthLabel = document.querySelector("#password-strength-label");
	const successHeading = document.querySelector("#success-heading");
	const successCallsign = document.querySelector("#success-callsign");
	const passwordToggles = [...document.querySelectorAll(".password-toggle")];
	let termsErrorShown = false;
	let isSubmitting = false;

	const getValidation = (id) => {
		const input = fields[id];

		if (id === "callsign") {
			const value = input.value.trim();
			if (!value) return { valid: false, message: "Enter a callsign", fault: "Missing" };
			if (value.length < 3) return { valid: false, message: "Use at least 3 characters", fault: "Too short" };
			if (value.length > 20) return { valid: false, message: "Use 20 characters or fewer", fault: "Too long" };
			if (!/^[A-Za-z0-9_-]+$/.test(value)) {
				return { valid: false, message: "Use letters, numbers, _ or - only", fault: "Bad character" };
			}
			return { valid: true, value };
		}

		if (id === "email") {
			if (!input.value.trim()) return { valid: false, message: "Enter your email", fault: "Missing" };
			if (input.validity.typeMismatch) {
				return { valid: false, message: "Enter a valid email, like you@example.com", fault: "Malformed" };
			}
			return { valid: true, value: input.value.trim() };
		}

		if (id === "password") {
			if (!input.value) return { valid: false, message: "Enter a password", fault: "Missing" };
			if (input.value.length < 8) {
				return { valid: false, message: "Use at least 8 characters", fault: "Too short" };
			}
			return { valid: true, value: input.value };
		}

		if (id === "confirm-password") {
			if (!input.value) {
				return { valid: false, message: "Confirm your password", fault: "Missing" };
			}
			if (input.value !== fields.password.value) {
				return { valid: false, message: "Passwords don't match", fault: "Mismatch" };
			}
			return { valid: true, value: input.value };
		}

		if (!input.checked) {
			return { valid: false, message: "Accept the terms to continue", fault: "Required" };
		}
		return { valid: true, value: true };
	};

	const hasValue = (id) => {
		if (id === "terms") return fields.terms.checked;
		const value = fields[id].value;
		return id === "callsign" || id === "email" ? Boolean(value.trim()) : Boolean(value);
	};

	const renderField = (id) => {
		const validation = getValidation(id);
		const showError = id === "terms"
			? termsErrorShown && !validation.valid
			: states[id].checked && !validation.valid;
		const input = fields[id];
		const error = errors[id];

		if (error) {
			error.textContent = validation.message || "";
			error.hidden = !showError;
		}

		input.setAttribute("aria-invalid", String(showError));
		if (showError && error?.id) {
			input.setAttribute("aria-errormessage", error.id);
		} else {
			input.removeAttribute("aria-errormessage");
		}

		if (id === "callsign") {
			document.querySelector("#callsign-hint").hidden = showError;
		}
	};

	const updateOperatorStatus = () => {
		let readyCount = 0;

		for (const id of fieldOrder) {
			const validation = getValidation(id);
			const row = statusRows[id];
			const showFault = id === "terms"
				? termsErrorShown && !validation.valid
				: states[id].checked && !validation.valid;

			if (validation.valid) readyCount += 1;

			if (row.status) {
				row.status.hidden = showFault;
				row.status.textContent = validation.valid ? "OK" : (id === "terms" ? "Required" : "Pending");
				row.status.classList.toggle("is-valid", validation.valid);
				row.status.classList.remove("is-provisioned", "is-required", "is-error", "is-locked");
			}

			if (row.fault) {
				row.fault.textContent = showFault ? validation.fault : "";
				row.fault.hidden = !showFault;
			}
		}

		if (callsignReadout) {
			const callsign = getValidation("callsign");
			callsignReadout.textContent = callsign.valid ? callsign.value : "Unassigned";
		}

		if (progressReadout) progressReadout.textContent = `[${readyCount}]/5 ready`;
	};

	const updatePasswordStrength = () => {
		const password = fields.password.value;
		if (!strengthMeter || !strengthLabel) return;

		if (!password) {
			strengthMeter.hidden = true;
			strengthMeter.setAttribute("aria-valuenow", "0");
			strengthMeter.setAttribute("aria-valuetext", "No password entered");
			strengthLabel.textContent = "";
			return;
		}

		let score = 1;
		if (password.length >= 8) {
			if (password.length >= 12) score += 1;
			if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
			if (/\d/.test(password)) score += 1;
			if (/[^A-Za-z0-9]/.test(password)) score += 1;
		}
		score = Math.min(score, 4);

		const labels = ["", "Weak", "Fair", "Good", "Strong"];
		const label = labels[score];
		strengthMeter.hidden = false;
		strengthMeter.setAttribute("aria-valuenow", String(score));
		strengthMeter.setAttribute("aria-valuetext", label);
		strengthLabel.textContent = label;
	};

	const setPasswordVisibility = (button, visible) => {
		const input = document.getElementById(button.getAttribute("aria-controls"));
		const icon = button.querySelector("img");
		if (!input) return;

		input.type = visible ? "text" : "password";
		button.setAttribute("aria-label", visible ? "Hide password" : "Show password");
		button.setAttribute("aria-pressed", String(visible));
		if (icon) icon.src = visible ? "./assets/images/icon-eye-off.svg" : "./assets/images/icon-eye.svg";
	};

	const setOperatorLocked = () => {
		for (const id of fieldOrder) {
			const row = statusRows[id];
			if (row.status) {
				row.status.hidden = false;
				row.status.textContent = "Locked";
				row.status.className = "operator-status is-locked";
			}
			if (row.fault) {
				row.fault.textContent = "";
				row.fault.hidden = true;
			}
		}
		if (progressReadout) progressReadout.textContent = "Provisioned";
	};

	for (const id of fieldOrder) {
		const input = fields[id];

		if (id === "terms") {
			input.addEventListener("change", () => {
				termsErrorShown = false;
				states.terms.checked = false;
				renderField("terms");
				updateOperatorStatus();
			});
			continue;
		}

		input.addEventListener("blur", () => {
			if (hasValue(id)) states[id].checked = true;
			if (states[id].checked) renderField(id);
			updateOperatorStatus();
		});

		input.addEventListener("input", () => {
			if (states[id].checked) renderField(id);
			if (id === "password") {
				updatePasswordStrength();
				if (states["confirm-password"].checked) renderField("confirm-password");
			}
			updateOperatorStatus();
		});
	}

	for (const button of passwordToggles) {
		button.addEventListener("click", () => {
			const input = document.getElementById(button.getAttribute("aria-controls"));
			if (input) setPasswordVisibility(button, input.type === "password");
		});
	}

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		if (isSubmitting) return;

		for (const id of fieldOrder) {
			states[id].checked = true;
		}

		const invalidFields = fieldOrder.filter((id) => !getValidation(id).valid);
		termsErrorShown = invalidFields.includes("terms");
		for (const id of fieldOrder) renderField(id);
		updateOperatorStatus();

		if (invalidFields.length > 0) {
			if (announcement) {
				const count = invalidFields.length;
				announcement.textContent = `${count} field${count === 1 ? "" : "s"} need${count === 1 ? "s" : ""} attention`;
			}
			fields[invalidFields[0]].focus();
			return;
		}

		isSubmitting = true;
		if (announcement) announcement.textContent = "";

		for (const button of passwordToggles) setPasswordVisibility(button, false);
		form.querySelectorAll("input, .password-toggle").forEach((control) => {
			control.disabled = true;
		});
		if (submitButton) {
			submitButton.disabled = true;
			submitButton.setAttribute("aria-busy", "true");
		}
		if (submitLabel) submitLabel.hidden = true;
		if (loadingLabel) loadingLabel.hidden = false;
		setOperatorLocked();

		window.setTimeout(() => {
			signupView.hidden = true;
			successView.hidden = false;
			if (successCallsign) successCallsign.textContent = getValidation("callsign").value;
			if (successHeading) {
				successHeading.setAttribute("tabindex", "-1");
				successHeading.focus();
			}
		}, 1200);
	});

	updatePasswordStrength();
	updateOperatorStatus();
}
