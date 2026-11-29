const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    });
  });
}

const form = document.querySelector("#quote-form");
const message = document.querySelector("#form-message");

const SUPABASE_URL = "https://yaordblxfncthpypcofz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_0tuI57JZm7fo7lDnn3rApg_Am3CkO7q";

if (form && message) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);

    const payload = {
      first_name: String(formData.get("firstName") || "").trim(),
      last_name: String(formData.get("lastName") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      phone: String(formData.get("phone") || "").trim() || null,
      project_type: String(formData.get("project") || "").trim(),
      message: String(formData.get("message") || "").trim() || null,
      source: "website"
    };

    message.textContent = "Sending your request...";
    if (submitButton) submitButton.disabled = true;

    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_PUBLISHABLE_KEY,
          "Authorization": `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Unable to submit estimate request.");
      }

      form.reset();
      message.textContent = "Thanks — your estimate request was received.";
    } catch (error) {
      console.error("Lead submission failed:", error);
      message.textContent = "Something went wrong. Please try again or call us directly.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();
