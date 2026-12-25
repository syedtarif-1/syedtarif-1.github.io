(function () {
  "use strict";

  const root = document.documentElement;
  const navToggle = document.querySelector(".nav-toggle");
  const navMenu = document.querySelector(".nav-menu");
  const themeToggle = document.querySelector(".theme-toggle");
  const year = document.querySelector("#year");
  const projectsGrid = document.querySelector("#project-grid");
  const projectFilters = document.querySelector("#project-filters");
  const projectSearch = document.querySelector("#project-search");
  const projectEmpty = document.querySelector("#project-empty");
  const projectDialog = document.querySelector("#project-dialog");
  const dialogContent = document.querySelector("#dialog-content");
  const contactForm = document.querySelector("#contact-form");
  const contactSubmit = document.querySelector("#contact-submit");
  const formStatus = document.querySelector("#form-status");
  let sharedPortfolioData = null;

  const categories = ["All", "Full Stack Development", "Frontend Development", "Backend Development", "Mobile Applications", "Management Systems", "AI / Developer Tools"];
  let activeCategory = "All";
  let searchTerm = "";

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  function safeResourceUrl(value) {
    const url = String(value || "").trim();
    if (/^https:\/\//i.test(url)) return url;
    return /^(?!\/\/)(?![a-z][a-z\d+.-]*:)[^\s]+$/i.test(url) ? url : "";
  }

  function getProjects() {
    return sharedPortfolioData && Array.isArray(sharedPortfolioData.projects)
      ? sharedPortfolioData.projects
      : window.DEFAULT_PORTFOLIO_PROJECTS || [];
  }

  function getProfileData() {
    const fallback = window.DEFAULT_PORTFOLIO_PROFILE_DATA || {};
    const saved = sharedPortfolioData && sharedPortfolioData.profile;
    return saved && typeof saved === "object" ? { ...fallback, ...saved } : fallback;
  }

  function isRealExternalUrl(value) {
    const url = String(value || "").trim();
    return /^https:\/\/(?!github\.com\/$)[^\s]+/i.test(url) && url !== "https://github.com/";
  }

  function inferCategory(project) {
    if (project.category) return project.category;
    const text = `${project.title} ${project.description} ${(project.tags || []).join(" ")}`.toLowerCase();
    if (/flutter|mobile|masjid/.test(text)) return "Mobile Applications";
    if (/dashboard|management|hospital|apartment|admin/.test(text)) return "Management Systems";
    if (/ai|detection|prediction|fraud|attendance|bug/.test(text)) return "AI / Developer Tools";
    if (/node|api|backend|c#|\.net/.test(text)) return "Backend Development";
    if (/next|firebase|marketplace|dairy|poultry/.test(text)) return "Full Stack Development";
    return "Frontend Development";
  }

  function closeMenu() {
    navMenu?.classList.remove("open");
    document.body.classList.remove("menu-open");
    navToggle?.setAttribute("aria-expanded", "false");
    if (navToggle) {
      navToggle.setAttribute("aria-label", "Open navigation menu");
      navToggle.innerHTML = '<i class="bi bi-list" aria-hidden="true"></i>';
    }
  }

  function setupNavigation() {
    navToggle?.addEventListener("click", () => {
      const open = navMenu.classList.toggle("open");
      document.body.classList.toggle("menu-open", open);
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
      navToggle.innerHTML = open ? '<i class="bi bi-x-lg" aria-hidden="true"></i>' : '<i class="bi bi-list" aria-hidden="true"></i>';
    });
    document.querySelectorAll(".nav-link, .footer-links a, .brand").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });
  }

  function setupTheme() {
    if (localStorage.getItem("portfolio-theme") === "light") root.classList.add("light-theme");
    updateThemeIcon();
    themeToggle?.addEventListener("click", () => {
      root.classList.toggle("light-theme");
      localStorage.setItem("portfolio-theme", root.classList.contains("light-theme") ? "light" : "dark");
      updateThemeIcon();
    });
  }

  function updateThemeIcon() {
    if (!themeToggle) return;
    const isLight = root.classList.contains("light-theme");
    themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    themeToggle.innerHTML = isLight ? '<i class="bi bi-moon-stars-fill" aria-hidden="true"></i>' : '<i class="bi bi-sun-fill" aria-hidden="true"></i>';
  }

  function setupProfileImage() {
    const imagePath = getProfileData().profileImage || "assets/images/profile-coding.jpeg";
    document.querySelectorAll(".profile-img, .brand-photo, .workbench-image img").forEach((image) => { image.src = safeResourceUrl(imagePath); });
  }

  function renderSkills() {
    const target = document.querySelector("#skill-groups");
    if (!target) return;
    const data = getProfileData();
    const groups = Array.isArray(data.skillGroups) ? data.skillGroups : [{ name: "Skills", items: (data.skills || []).map(([name]) => name) }];
    target.innerHTML = groups.map((group) => `<article class="skill-group reveal"><h3>${escapeHtml(group.name)}</h3><p>${(group.items || []).map(escapeHtml).join(" · ")}</p></article>`).join("");
  }

  function renderFilters() {
    if (!projectFilters) return;
    projectFilters.innerHTML = categories.map((category) => `<button class="filter-button" type="button" role="tab" aria-selected="${category === activeCategory}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("");
    projectFilters.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => {
      activeCategory = button.dataset.category || "All";
      renderFilters();
      renderProjects();
    }));
  }

  function projectMatches(project) {
    const category = inferCategory(project);
    const search = `${project.title} ${project.description} ${category} ${(project.tags || []).join(" ")}`.toLowerCase();
    return (activeCategory === "All" || category === activeCategory) && (!searchTerm || search.includes(searchTerm));
  }

  function linkMarkup(url, label, className) {
    return isRealExternalUrl(url) ? `<a class="${className || "text-link"}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} <i class="bi bi-arrow-up-right" aria-hidden="true"></i></a>` : "";
  }

  function renderProjectCard(project, index) {
    const category = inferCategory(project);
    const features = Array.isArray(project.features) ? project.features : [];
    const demo = linkMarkup(project.demoUrl, "Live site", "text-link");
    const repo = linkMarkup(project.githubUrl, "Repository", "text-link");
    return `<article class="project-card reveal"><div class="project-thumb"><img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.alt || project.title)}" width="1200" height="750" loading="lazy" /></div><div class="project-body"><div class="project-meta"><span class="project-category">${escapeHtml(category)}</span><span class="project-index">${String(index + 1).padStart(2, "0")}</span></div><h3>${escapeHtml(project.title)}</h3><p>${escapeHtml(project.description)}</p><div class="tags">${(project.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div><div class="card-actions"><button class="text-link" type="button" data-project-index="${index}">Details <i class="bi bi-arrow-up-right" aria-hidden="true"></i></button>${demo || '<span class="availability">Live site coming soon</span>'}${repo}</div></div></article>`;
  }

  function renderProjects() {
    if (!projectsGrid) return;
    const projects = getProjects().map((project) => ({ ...project, category: inferCategory(project) }));
    const matches = projects.filter(projectMatches);
    projectsGrid.innerHTML = matches.map((project) => renderProjectCard(project, projects.indexOf(project))).join("");
    if (projectEmpty) projectEmpty.hidden = matches.length !== 0;
    projectsGrid.querySelectorAll("[data-project-index]").forEach((button) => button.addEventListener("click", () => openProjectDetails(projects[Number(button.dataset.projectIndex)])));
    setupReveal();
  }

  function openProjectDetails(project) {
    if (!project || !projectDialog || !dialogContent) return;
    const category = inferCategory(project);
    const features = Array.isArray(project.features) && project.features.length ? `<ul class="dialog-features">${project.features.map((feature) => `<li>${escapeHtml(feature)}</li>`).join("")}</ul>` : "";
    const demo = linkMarkup(project.demoUrl, "Open live site", "btn btn-primary");
    const repo = linkMarkup(project.githubUrl, "View repository", "btn btn-quiet");
    dialogContent.innerHTML = `<span class="dialog-category">${escapeHtml(category)}</span><h2 class="dialog-title" id="dialog-title">${escapeHtml(project.title)}</h2><p class="dialog-description">${escapeHtml(project.description)}</p>${features}<div class="dialog-actions">${demo || '<span class="availability">Live site coming soon</span>'}${repo || '<span class="availability">Repository link unavailable</span>'}</div>`;
    if (typeof projectDialog.showModal === "function") projectDialog.showModal();
    else projectDialog.setAttribute("open", "");
  }

  function setupProjectDialog() {
    const close = () => {
      if (!projectDialog?.open) return;
      if (typeof projectDialog.close === "function") projectDialog.close();
      else projectDialog.removeAttribute("open");
    };
    document.querySelector(".dialog-close")?.addEventListener("click", close);
    projectDialog?.addEventListener("click", (event) => { if (event.target === projectDialog) close(); });
  }

  function renderCertificates() {
    const target = document.querySelector("#certificate-grid");
    const certificates = getProfileData().certificates || [];
    if (!target) return;
    target.innerHTML = certificates.map((certificate) => {
      const image = safeResourceUrl(certificate.image);
      const pdf = safeResourceUrl(certificate.pdf);
      const details = [certificate.cost, certificate.issuedOn, certificate.validUntil].filter(Boolean).map(escapeHtml).join(" · ");
      return `<article class="certificate-card reveal"><div class="certificate-inner"><div class="certificate-front"><img src="${escapeHtml(image)}" alt="${escapeHtml(certificate.name)} certificate" width="800" height="570" loading="lazy" /><div class="certificate-caption"><span>${escapeHtml(certificate.issuer)}</span><h3>${escapeHtml(certificate.name)}</h3><p>${escapeHtml(certificate.description || "")}</p>${certificate.passingYear ? `<span>${escapeHtml(certificate.passingYear)}</span>` : ""}${details ? `<p>${details}</p>` : ""}${pdf ? `<a class="btn btn-quiet certificate-link" href="${escapeHtml(pdf)}" target="_blank" rel="noopener">View certificate <i class="bi bi-arrow-up-right" aria-hidden="true"></i></a>` : '<span class="availability">Certificate record available</span>'}</div></div></div></article>`;
    }).join("");
  }

  function renderEducation() {
    const target = document.querySelector("#education-stack");
    if (!target) return;
    target.innerHTML = (getProfileData().education || []).map((item) => {
      const match = String(item.details || "").match(/(?:CGPA|GPA)\s*:\s*([0-9.]+)/i);
      return `<article class="education-card"><span>${escapeHtml(item.period)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.details)}</p>${match ? `<strong>${escapeHtml(match[1])} CGPA</strong>` : ""}</article>`;
    }).join("");
  }

  async function loadSharedPortfolioData() {
    try {
      const response = await fetch("/data/portfolio.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`Could not load portfolio content (${response.status}).`);
      const data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("The published portfolio data has an invalid format.");
      }
      sharedPortfolioData = data;
    } catch (error) {
      console.error("Portfolio content could not be loaded; showing built-in defaults.", error);
    }

    setupProfileImage();
    renderSkills();
    renderProjects();
    renderCertificates();
    renderEducation();
    setupReveal();
  }

  function setupReveal() {
    const items = document.querySelectorAll(".reveal:not([data-reveal-ready])");
    if (!("IntersectionObserver" in window)) { items.forEach((item) => item.classList.add("visible")); return; }
    const observer = new IntersectionObserver((entries, currentObserver) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add("visible"); currentObserver.unobserve(entry.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach((item) => { item.dataset.revealReady = "true"; observer.observe(item); });
  }

  function setupActiveLinks() {
    const links = document.querySelectorAll(".nav-link");
    const sections = document.querySelectorAll("main section[id]");
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) links.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`)); }), { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    sections.forEach((section) => observer.observe(section));
  }

  function setFieldError(field, message) {
    const row = field.closest(".form-row");
    const error = document.getElementById(`${field.id}-error`);
    row?.classList.toggle("invalid", Boolean(message));
    field.setAttribute("aria-invalid", String(Boolean(message)));
    if (error) error.textContent = message;
  }

  function validateField(field) {
    const value = field.value.trim();
    if (!value) { setFieldError(field, "This field is required."); return false; }
    if (field.name === "fullName" && value.length < 2) { setFieldError(field, "Please enter at least two characters."); return false; }
    if (field.name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setFieldError(field, "Enter a valid email address so I can reply."); return false; }
    if (field.name === "subject" && value.length < 3) { setFieldError(field, "Add a short subject so the message has context."); return false; }
    if (field.name === "message" && value.length < 10) { setFieldError(field, "Write at least 10 characters about the project or opportunity."); return false; }
    setFieldError(field, "");
    return true;
  }

  
function setupContactForm() {
  if (!contactForm || !contactSubmit || !formStatus) return;

  const fields = [
    contactForm.querySelector('[name="fullName"]'),
    contactForm.querySelector('[name="email"]'),
    contactForm.querySelector('[name="visitor_subject"]'),
    contactForm.querySelector('[name="message"]')
  ].filter(Boolean);

  fields.forEach((field) => {
    field.addEventListener("blur", () => validateField(field));

    field.addEventListener("input", () => {
      if (field.getAttribute("aria-invalid") === "true") {
        validateField(field);
      }
    });
  });

  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (contactForm.elements.website?.value) {
      formStatus.textContent = "Unable to send this message.";
      formStatus.classList.add("error");
      return;
    }

    const valid = fields.map(validateField).every(Boolean);

    if (!valid) {
      formStatus.textContent =
        "Please fix the highlighted fields before sending.";
      formStatus.classList.add("error");

      fields.find(
        field => field.getAttribute("aria-invalid") === "true"
      )?.focus();

      return;
    }

    contactSubmit.disabled = true;
    contactSubmit.textContent = "Sending...";
    formStatus.textContent = "";
    formStatus.classList.remove("error");

    try {
      const formData = new FormData(contactForm);

      const visitorSubject = String(
        formData.get("visitor_subject") || ""
      ).trim();

      formData.set(
        "subject",
        `Portfolio Contact: ${visitorSubject}`
      );

      const response = await fetch(
        "https://api.web3forms.com/submit",
        {
          method: "POST",
          body: formData
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Message sending failed."
        );
      }

      formStatus.textContent =
        "Thank you! Your message has been sent successfully.";

      contactForm.reset();

      fields.forEach(field => {
        setFieldError(field, "");
      });

    } catch (error) {
      console.error("Web3Forms Error:", error);

      formStatus.textContent =
        "Message could not be sent. Please try again.";

      formStatus.classList.add("error");

    } finally {
      contactSubmit.disabled = false;

      contactSubmit.innerHTML =
        'Send Message <i class="bi bi-arrow-up-right" aria-hidden="true"></i>';
    }
  });
}


  if (year) year.textContent = String(new Date().getFullYear());
  setupNavigation();
  setupTheme();
  renderFilters();
  setupProjectDialog();
  setupReveal();
  setupActiveLinks();
  setupContactForm();
  setupAssistant();
  projectSearch?.addEventListener("input", () => { searchTerm = projectSearch.value.trim().toLowerCase(); renderProjects(); });
  loadSharedPortfolioData();
})();
