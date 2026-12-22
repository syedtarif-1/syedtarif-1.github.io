(function () {
  "use strict";

  const root = document.documentElement;
  const themeToggle = document.querySelector(".theme-toggle");
  const headerTitle = document.querySelector("#admin-header-title");
  const adminLogoutBtn = document.querySelector("#admin-logout-btn");
  const connectionStatus = document.querySelector("#admin-connection-status");
  const adminNav = document.querySelector("#admin-nav");
  const adminPanel = document.querySelector(".admin-panel");

  // Auth elements
  const authScreen = document.querySelector("#admin-auth-screen");
  const authForm = document.querySelector("#admin-auth-form");
  const authUsernameInput = document.querySelector("#admin-auth-username");
  const authTokenInput = document.querySelector("#admin-auth-token");
  const authError = document.querySelector("#admin-auth-error");
  const adminShell = document.querySelector("#admin-shell");

  // Project management elements
  const form = document.querySelector("#project-form");
  const projectIndex = document.querySelector("#project-index");
  const titleInput = document.querySelector("#project-title");
  const descriptionInput = document.querySelector("#project-description");
  const imageInput = document.querySelector("#project-image");
  const tagsInput = document.querySelector("#project-tags");
  const demoInput = document.querySelector("#project-demo");
  const githubInput = document.querySelector("#project-github");
  const clearFormButton = document.querySelector("#clear-form");
  const resetProjectsButton = document.querySelector("#reset-projects");
  const exportButton = document.querySelector("#export-projects");
  const projectsList = document.querySelector("#admin-projects");
  const status = document.querySelector("#admin-status");

  // Profile elements
  const profileForm = document.querySelector("#profile-form");
  const profileInput = document.querySelector("#profile-image");
  const resetProfileButton = document.querySelector("#reset-profile");
  const certificatePdf = document.querySelector("#certificate-pdf");
  const certificateIssuedOn = document.querySelector("#certificate-issued-on");
  const certificateValidUntil = document.querySelector("#certificate-valid-until");

  // Education, skills, and certificate management elements
  const educationForm = document.querySelector("#education-form");
  const educationIndex = document.querySelector("#education-index");
  const educationPeriod = document.querySelector("#education-period");
  const educationTitle = document.querySelector("#education-title");
  const educationDetails = document.querySelector("#education-details");
  const clearEducationButton = document.querySelector("#clear-education");
  const educationList = document.querySelector("#admin-education");
  const educationStatus = document.querySelector("#education-status");
  const skillForm = document.querySelector("#skill-form");
  const skillIndex = document.querySelector("#skill-index");
  const skillName = document.querySelector("#skill-name");
  const skillLevel = document.querySelector("#skill-level");
  const skillIcon = document.querySelector("#skill-icon");
  const clearSkillButton = document.querySelector("#clear-skill");
  const skillList = document.querySelector("#admin-skills");
  const skillStatus = document.querySelector("#skill-status");
  const certificateForm = document.querySelector("#certificate-form");
  const certificateIndex = document.querySelector("#certificate-index");
  const certificateImage = document.querySelector("#certificate-image");
  const certificateIssuer = document.querySelector("#certificate-issuer");
  const certificateName = document.querySelector("#certificate-name");
  const certificateDescription = document.querySelector("#certificate-description");
  const certificateCost = document.querySelector("#certificate-cost");
  const certificateYear = document.querySelector("#certificate-year");
  const clearCertificateButton = document.querySelector("#clear-certificate");
  const certificateList = document.querySelector("#admin-certificates");
  const certificateStatus = document.querySelector("#certificate-status");

  const REPOSITORY = "syedtarif-1/syedtarif-1.github.io";
  const PORTFOLIO_PATHS = [
    "public/data/portfolio.json",
    "data/portfolio.json",
    "dist/data/portfolio.json"
  ];
  const TOKEN_STORAGE_KEY = "portfolio-github-token";
  const USER_STORAGE_KEY = "portfolio-github-user";

  let projects = readProjects();
  let profileData = readProfileData();
  let portfolioPath = "";
  let portfolioSha = "";
  let saveInProgress = false;

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function isAuthenticated() {
    return Boolean(sessionStorage.getItem(TOKEN_STORAGE_KEY));
  }

  function githubHeaders(token) {
    return {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  async function githubRequest(token, path, options = {}) {
    const response = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: { ...githubHeaders(token), ...options.headers }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(`GitHub API error (${response.status}): ${result.message || response.statusText}`);
    }
    return result;
  }

  function decodeBase64Utf8(value) {
    const binary = window.atob(value.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function encodeBase64Utf8(value) {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return window.btoa(binary);
  }

  function applyPortfolioData(data) {
    projects = Array.isArray(data.projects) ? data.projects : [...window.DEFAULT_PORTFOLIO_PROJECTS];
    const savedProfile = data.profile && typeof data.profile === "object" ? data.profile : {};
    const defaultProfile = JSON.parse(JSON.stringify(window.DEFAULT_PORTFOLIO_PROFILE_DATA));
    profileData = {
      ...defaultProfile,
      ...savedProfile,
      education: Array.isArray(savedProfile.education) ? savedProfile.education : defaultProfile.education,
      skills: Array.isArray(savedProfile.skills) ? savedProfile.skills : defaultProfile.skills,
      skillGroups: Array.isArray(savedProfile.skillGroups) ? savedProfile.skillGroups : defaultProfile.skillGroups,
      certificates: Array.isArray(savedProfile.certificates) ? savedProfile.certificates : defaultProfile.certificates
    };
  }

  async function readPortfolioFromGitHub(token) {
    const user = await githubRequest(token, "/user");
    let file = null;
    for (const path of PORTFOLIO_PATHS) {
      try {
        file = await githubRequest(token, `/repos/${REPOSITORY}/contents/${path}`);
        portfolioPath = path;
        break;
      } catch (error) {
        if (!error.message.startsWith("GitHub API error (404):")) throw error;
      }
    }
    if (!file) {
      throw new Error("Portfolio data was not found. Upload the site files to the repository first.");
    }
    const data = JSON.parse(decodeBase64Utf8(file.content));
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("The portfolio data file has an invalid format.");
    }
    portfolioSha = file.sha;
    applyPortfolioData(data);
    return user;
  }

  async function savePortfolio() {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token || !portfolioSha || !portfolioPath) throw new Error("GitHub is not connected. Please sign in again.");

    const content = JSON.stringify({ projects, profile: profileData }, null, 2);
    const result = await githubRequest(token, `/repos/${REPOSITORY}/contents/${portfolioPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Update portfolio content from admin panel",
        content: encodeBase64Utf8(content),
        sha: portfolioSha
      })
    });
    portfolioSha = result.content.sha;
  }

  function snapshotPortfolio() {
    return JSON.parse(JSON.stringify({ projects, profileData }));
  }

  function restorePortfolio(snapshot) {
    projects = snapshot.projects;
    profileData = snapshot.profileData;
    renderProjects();
    renderProfileLists();
    updateOverviewStats();
    if (profileInput) profileInput.value = profileData.profileImage || "assets/images/profile-coding.jpeg";
  }

  async function persistPortfolio(target, message, snapshot) {
    if (saveInProgress) {
      showStatus(target, "A save is already in progress. Please wait.", true);
      return false;
    }
    saveInProgress = true;
    adminShell?.querySelectorAll("button, input, textarea").forEach((control) => { control.disabled = true; });
    try {
      await savePortfolio();
      showStatus(target, message);
      return true;
    } catch (error) {
      restorePortfolio(snapshot);
      showStatus(target, error.message, true);
      return false;
    } finally {
      saveInProgress = false;
      adminShell?.querySelectorAll("button, input, textarea").forEach((control) => { control.disabled = false; });
    }
  }

  function setAuthenticatedState(authenticated) {
    if (authenticated) {
      if (authScreen) {
        authScreen.hidden = true;
        authScreen.style.display = "none";
      }
      if (adminShell) {
        adminShell.hidden = false;
        adminShell.style.display = "";
      }
      if (adminLogoutBtn) adminLogoutBtn.style.display = "inline-flex";
      if (connectionStatus) connectionStatus.textContent = `Connected as ${sessionStorage.getItem(USER_STORAGE_KEY)}`;
      if (headerTitle) headerTitle.textContent = "Manage portfolio content.";
      renderProjects();
      renderProfileLists();
      if (profileInput) profileInput.value = profileData.profileImage || "assets/images/profile-coding.jpeg";
      updateOverviewStats();
      setActiveAdminSection("overview");
    } else {
      if (authScreen) {
        authScreen.hidden = false;
        authScreen.style.display = "flex";
      }
      if (adminShell) {
        adminShell.hidden = true;
        adminShell.style.display = "none";
      }
      if (adminLogoutBtn) adminLogoutBtn.style.display = "none";
      if (connectionStatus) connectionStatus.textContent = "Not connected";
      if (headerTitle) headerTitle.textContent = "GitHub Admin Login";
    }
  }

  function readProjects() {
    return [...window.DEFAULT_PORTFOLIO_PROJECTS];
  }

  function readProfileData() {
    return JSON.parse(JSON.stringify(window.DEFAULT_PORTFOLIO_PROFILE_DATA));
  }

  function normalizeExternalUrl(value) {
    const url = String(value || "").trim();
    if (!url || url.startsWith("#") || url.startsWith("mailto:") || url.startsWith("tel:")) return url;
    if (/^(https?:\/\/|\/\/)/i.test(url)) return url;
    return `https://${url}`;
  }

  function showStatus(targetEl, message, isError = false) {
    if (!targetEl) return;
    targetEl.textContent = message;
    targetEl.style.color = isError ? "#ff6b7d" : "var(--primary)";
    window.setTimeout(() => {
      targetEl.textContent = "";
    }, 3200);
  }

  function updateOverviewStats() {
    const counts = {
      "overview-project-count": projects.length,
      "overview-skill-count": profileData.skills.length,
      "overview-certificate-count": profileData.certificates.length,
      "overview-education-count": profileData.education.length
    };

    Object.entries(counts).forEach(([id, value]) => {
      const element = document.querySelector(`#${id}`);
      if (element) element.textContent = String(value);
    });
  }

  function setActiveAdminSection(section) {
    const titleMap = {
      overview: "Portfolio control center",
      projects: "Manage portfolio projects",
      profile: "Manage profile presentation",
      education: "Manage education history",
      skills: "Manage technical skills",
      certificates: "Manage certificates",
      security: "Manage admin security"
    };

    document.querySelectorAll(".admin-nav-button").forEach((button) => {
      const isActive = button.dataset.section === section;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-current", isActive ? "page" : "false");
    });

    document.querySelectorAll("[data-admin-section]").forEach((element) => {
      const isActive = element.dataset.adminSection === section;
      element.classList.toggle("is-active", isActive);
      element.classList.toggle("admin-hidden", !isActive);
    });

    if (adminPanel) adminPanel.classList.toggle("admin-hidden", section === "overview");
    if (headerTitle) headerTitle.textContent = titleMap[section] || titleMap.overview;
  }

  function setupAdminNavigation() {
    adminNav?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-section]");
      if (!button || !isAuthenticated()) return;
      setActiveAdminSection(button.dataset.section);
    });

    document.querySelectorAll("[data-open-section]").forEach((button) => {
      button.addEventListener("click", () => setActiveAdminSection(button.dataset.openSection));
    });

    setActiveAdminSection("overview");
  }

  function setupTheme() {
    if (localStorage.getItem("portfolio-theme") === "light") {
      root.classList.add("light-theme");
    }

    updateThemeIcon();
    themeToggle?.addEventListener("click", () => {
      root.classList.toggle("light-theme");
      localStorage.setItem(
        "portfolio-theme",
        root.classList.contains("light-theme") ? "light" : "dark"
      );
      updateThemeIcon();
    });
  }

  function updateThemeIcon() {
    if (!themeToggle) return;
    const isLight = root.classList.contains("light-theme");
    themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    themeToggle.innerHTML = isLight
      ? '<i class="bi bi-moon-stars-fill" aria-hidden="true"></i>'
      : '<i class="bi bi-sun-fill" aria-hidden="true"></i>';
  }

  function setupAuth() {
    authForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const username = authUsernameInput?.value.trim() || "";
      const token = authTokenInput?.value.trim() || "";
      if (!username || !token) return;

      const submitButton = document.querySelector("#admin-auth-submit");
      if (submitButton) submitButton.disabled = true;
      if (authError) authError.textContent = "";
      try {
        const user = await readPortfolioFromGitHub(token);
        if (user.login.toLowerCase() !== username.toLowerCase()) {
          throw new Error(`The token belongs to GitHub user "${user.login}", not "${username}".`);
        }
        sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
        sessionStorage.setItem(USER_STORAGE_KEY, user.login);
        if (authTokenInput) authTokenInput.value = "";
        if (authError) authError.textContent = "";
        setAuthenticatedState(true);
      } catch (error) {
        portfolioPath = "";
        portfolioSha = "";
        if (authError) authError.textContent = error.message;
        const authCard = document.querySelector(".admin-auth-card");
        if (authCard) {
          authCard.classList.remove("shake");
          void authCard.offsetWidth;
          authCard.classList.add("shake");
        }
        authTokenInput?.focus();
        authTokenInput?.select();
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });

    adminLogoutBtn?.addEventListener("click", () => {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      portfolioSha = "";
      portfolioPath = "";
      setAuthenticatedState(false);
      authUsernameInput?.focus();
    });
  }

  async function restoreSession() {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const username = sessionStorage.getItem(USER_STORAGE_KEY);
    if (!token || !username) {
      setAuthenticatedState(false);
      return;
    }

    try {
      const user = await readPortfolioFromGitHub(token);
      if (user.login.toLowerCase() !== username.toLowerCase()) {
        throw new Error("The saved GitHub session does not match its account.");
      }
      setAuthenticatedState(true);
    } catch (error) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      portfolioSha = "";
      portfolioPath = "";
      setAuthenticatedState(false);
      if (authError) authError.textContent = `GitHub session expired or unavailable: ${error.message}`;
    }
  }

  function renderProjects() {
    if (!projectsList) return;

    projectsList.innerHTML = projects
      .map(
        (project, index) => `
          <article class="admin-project-row">
            <img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.alt || project.title)}" />
            <div>
              <h3>${escapeHtml(project.title)}</h3>
              <p>${escapeHtml(project.tags?.join(", ") || "")}</p>
            </div>
            <div class="admin-card-actions">
              <button class="btn btn-small btn-outline" type="button" data-edit="${index}">
                <i class="bi bi-pencil" aria-hidden="true"></i>
                Edit
              </button>
              <button class="btn btn-small btn-outline danger" type="button" data-delete="${index}">
                <i class="bi bi-trash" aria-hidden="true"></i>
                Delete
              </button>
            </div>
          </article>
        `
      )
      .join("");
  }

  function clearForm() {
    projectIndex.value = "";
    form?.reset();
    titleInput?.focus();
  }

  function fillForm(index) {
    const project = projects[index];
    if (!project) return;

    projectIndex.value = String(index);
    titleInput.value = project.title || "";
    descriptionInput.value = project.description || "";
    imageInput.value = project.image || "";
    tagsInput.value = project.tags?.join(", ") || "";
    demoInput.value = project.demoUrl || "";
    githubInput.value = project.githubUrl || "";
    titleInput.focus();
  }

  function setupProjectForm() {
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();

      const index = projectIndex.value;
      const existingProject = index !== "" ? projects[Number(index)] : null;

      const project = {
        title: titleInput.value.trim(),
        description: descriptionInput.value.trim(),
        image: imageInput.value.trim(),
        alt: `${titleInput.value.trim()} project preview`,
        tags: tagsInput.value
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        demoUrl: normalizeExternalUrl(demoInput.value) || "#projects",
        demoLabel: existingProject?.demoLabel || "Live Demo",
        githubUrl: normalizeExternalUrl(githubInput.value)
      };

      if (index === "") {
        projects.push(project);
      } else {
        projects[Number(index)] = project;
      }

      const saved = await persistPortfolio(status, index === "" ? "Project added and committed to GitHub." : "Project updated and committed to GitHub.", snapshot);
      renderProjects();
      updateOverviewStats();
      if (!saved) return;
      clearForm();
    });

    clearFormButton?.addEventListener("click", clearForm);

    projectsList?.addEventListener("click", async (event) => {
      if (!isAuthenticated()) return;
      const button = event.target.closest("button");
      if (!button) return;

      if (button.dataset.edit) {
        fillForm(Number(button.dataset.edit));
      }

      if (button.dataset.delete) {
        const snapshot = snapshotPortfolio();
        const index = Number(button.dataset.delete);
        projects.splice(index, 1);
        await persistPortfolio(status, "Project removed and committed to GitHub.", snapshot);
        renderProjects();
        updateOverviewStats();
      }
    });

    resetProjectsButton?.addEventListener("click", async () => {
      if (!isAuthenticated()) return;
      const confirmed = window.confirm("Reset all projects to default list?");
      if (confirmed) {
        const snapshot = snapshotPortfolio();
        projects = [...window.DEFAULT_PORTFOLIO_PROJECTS];
        await persistPortfolio(status, "Projects reset and committed to GitHub.", snapshot);
        renderProjects();
        clearForm();
        updateOverviewStats();
      }
    });

    exportButton?.addEventListener("click", () => {
      if (!isAuthenticated()) return;
      const blob = new Blob([JSON.stringify(projects, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "portfolio-projects.json";
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  function setupProfileForm() {
    if (profileInput) {
      profileInput.value = profileData.profileImage || "assets/images/profile-coding.jpeg";
    }

    profileForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();
      const imagePath = profileInput.value.trim();
      if (!imagePath) return;
      profileData.profileImage = imagePath;
      await persistPortfolio(status, "Profile image updated and committed to GitHub.", snapshot);
    });

    resetProfileButton?.addEventListener("click", async () => {
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();
      profileData.profileImage = "";
      if (profileInput) {
        profileInput.value = "assets/images/profile-coding.jpeg";
      }
      await persistPortfolio(status, "Profile image reset and committed to GitHub.", snapshot);
    });
  }

  function renderProfileLists() {
    if (educationList) {
      educationList.innerHTML = profileData.education.map((item, index) => `
        <div class="admin-item-row">
          <div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.period)} · ${escapeHtml(item.details)}</small></div>
          <div class="admin-card-actions"><button class="btn btn-small btn-outline" type="button" data-edit-education="${index}">Edit</button><button class="btn btn-small btn-outline danger" type="button" data-delete-education="${index}">Delete</button></div>
        </div>
      `).join("");
    }

    if (skillList) {
      skillList.innerHTML = profileData.skills.map(([name, level, icon], index) => `
        <div class="admin-item-row">
          <div><strong>${escapeHtml(name)}</strong><small>${Number(level) || 0}% · ${escapeHtml(icon || "bi-star")}</small></div>
          <div class="admin-card-actions"><button class="btn btn-small btn-outline" type="button" data-edit-skill="${index}">Edit</button><button class="btn btn-small btn-outline danger" type="button" data-delete-skill="${index}">Delete</button></div>
        </div>
      `).join("");
    }

    if (certificateList) {
      certificateList.innerHTML = profileData.certificates.map((item, index) => `
        <div class="admin-item-row">
          <div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.issuer)} · ${escapeHtml(item.passingYear)}</small></div>
          <div class="admin-card-actions"><button class="btn btn-small btn-outline" type="button" data-edit-certificate="${index}">Edit</button><button class="btn btn-small btn-outline danger" type="button" data-delete-certificate="${index}">Delete</button></div>
        </div>
      `).join("");
    }
  }

  function syncSkillGroups(previousName, nextName) {
    let found = false;
    profileData.skillGroups.forEach((group) => {
      group.items = group.items.flatMap((name) => {
        if (name !== previousName) return [name];
        found = true;
        return nextName ? [nextName] : [];
      });
    });

    if (nextName && !found) {
      let additional = profileData.skillGroups.find((group) => group.name === "Additional");
      if (!additional) {
        additional = { name: "Additional", items: [] };
        profileData.skillGroups.push(additional);
      }
      if (!additional.items.includes(nextName)) additional.items.push(nextName);
    }
  }

  function setupProfileContentForms() {
    renderProfileLists();

    educationForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();
      const item = { period: educationPeriod.value.trim(), title: educationTitle.value.trim(), details: educationDetails.value.trim() };
      const index = educationIndex.value;
      if (index === "") profileData.education.push(item);
      else profileData.education[Number(index)] = item;
      const saved = await persistPortfolio(educationStatus, index === "" ? "Education added and committed to GitHub." : "Education updated and committed to GitHub.", snapshot);
      renderProfileLists(); updateOverviewStats();
      if (saved) { educationForm.reset(); educationIndex.value = ""; }
    });

    clearEducationButton?.addEventListener("click", () => { educationForm.reset(); educationIndex.value = ""; educationPeriod.focus(); });
    educationList?.addEventListener("click", async (event) => {
      const button = event.target.closest("button");
      if (!button || !isAuthenticated()) return;
      const index = Number(button.dataset.editEducation ?? button.dataset.deleteEducation);
      if (button.dataset.editEducation !== undefined) {
        const item = profileData.education[index];
        educationIndex.value = index; educationPeriod.value = item.period; educationTitle.value = item.title; educationDetails.value = item.details; educationPeriod.focus();
      } else if (button.dataset.deleteEducation !== undefined) {
        const snapshot = snapshotPortfolio();
        profileData.education.splice(index, 1);
        await persistPortfolio(educationStatus, "Education removed and committed to GitHub.", snapshot);
        renderProfileLists(); updateOverviewStats();
      }
    });

    skillForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();
      const item = [skillName.value.trim(), Math.max(0, Math.min(100, Number(skillLevel.value) || 0)), skillIcon.value.trim() || "bi-star"];
      const index = skillIndex.value;
      if (index === "") {
        profileData.skills.push(item);
        syncSkillGroups("", item[0]);
      } else {
        const previousName = profileData.skills[Number(index)][0];
        profileData.skills[Number(index)] = item;
        syncSkillGroups(previousName, item[0]);
      }
      const saved = await persistPortfolio(skillStatus, index === "" ? "Skill added and committed to GitHub." : "Skill updated and committed to GitHub.", snapshot);
      renderProfileLists(); updateOverviewStats();
      if (saved) { skillForm.reset(); skillLevel.value = "75"; skillIndex.value = ""; }
    });

    clearSkillButton?.addEventListener("click", () => { skillForm.reset(); skillLevel.value = "75"; skillIndex.value = ""; skillName.focus(); });
    skillList?.addEventListener("click", async (event) => {
      const button = event.target.closest("button");
      if (!button || !isAuthenticated()) return;
      const index = Number(button.dataset.editSkill ?? button.dataset.deleteSkill);
      if (button.dataset.editSkill !== undefined) {
        const [name, level, icon] = profileData.skills[index];
        skillIndex.value = index; skillName.value = name; skillLevel.value = level; skillIcon.value = icon; skillName.focus();
      } else if (button.dataset.deleteSkill !== undefined) {
        const snapshot = snapshotPortfolio();
        const [previousName] = profileData.skills[index];
        profileData.skills.splice(index, 1);
        syncSkillGroups(previousName, "");
        await persistPortfolio(skillStatus, "Skill removed and committed to GitHub.", snapshot);
        renderProfileLists(); updateOverviewStats();
      }
    });

    certificateForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!isAuthenticated()) return;
      const snapshot = snapshotPortfolio();
      const item = {
        image: certificateImage.value.trim(), issuer: certificateIssuer.value.trim(), name: certificateName.value.trim(),
        description: certificateDescription.value.trim(), cost: certificateCost.value.trim() || "Not specified", passingYear: certificateYear.value.trim(),
        pdf: certificatePdf.value.trim(), issuedOn: certificateIssuedOn.value.trim(), validUntil: certificateValidUntil.value.trim()
      };
      const index = certificateIndex.value;
      if (index === "") profileData.certificates.push(item);
      else profileData.certificates[Number(index)] = item;
      const saved = await persistPortfolio(certificateStatus, index === "" ? "Certificate added and committed to GitHub." : "Certificate updated and committed to GitHub.", snapshot);
      renderProfileLists(); updateOverviewStats();
      if (saved) { certificateForm.reset(); certificateIndex.value = ""; }
    });

    clearCertificateButton?.addEventListener("click", () => { certificateForm.reset(); certificateIndex.value = ""; certificateImage.focus(); });
    certificateList?.addEventListener("click", async (event) => {
      const button = event.target.closest("button");
      if (!button || !isAuthenticated()) return;
      const index = Number(button.dataset.editCertificate ?? button.dataset.deleteCertificate);
      if (button.dataset.editCertificate !== undefined) {
        const item = profileData.certificates[index];
        certificateIndex.value = index; certificateImage.value = item.image; certificateIssuer.value = item.issuer; certificateName.value = item.name;
        certificateDescription.value = item.description; certificateCost.value = item.cost; certificateYear.value = item.passingYear;
        certificatePdf.value = item.pdf || ""; certificateIssuedOn.value = item.issuedOn || ""; certificateValidUntil.value = item.validUntil || ""; certificateImage.focus();
      } else if (button.dataset.deleteCertificate !== undefined) {
        const snapshot = snapshotPortfolio();
        profileData.certificates.splice(index, 1);
        await persistPortfolio(certificateStatus, "Certificate removed and committed to GitHub.", snapshot);
        renderProfileLists(); updateOverviewStats();
      }
    });
  }

  // Initialize
  setupTheme();
  setupAuth();
  setupProjectForm();
  setupProfileForm();
  setupProfileContentForms();
  setupAdminNavigation();

  restoreSession();
})();
