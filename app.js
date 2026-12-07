
const JOBS_URL = "./data/jobs.json";

const cityAliases = {
  bangalore: "Bengaluru",
  gurgaon: "Gurugram",
  delhi: "New Delhi",
  "navi mumbai": "Mumbai"
};

const searchInput = document.getElementById("search-input");
const cityFilter = document.getElementById("city-filter");
const jobList = document.getElementById("job-list");
const jobCount = document.getElementById("job-count");
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");
const clearFiltersButton = document.getElementById("clear-filters");

let allJobs = [];

function normalizeCity(city) {
  if (typeof city !== "string") return "";

  const cleaned = city.trim().replace(/\s+/g, " ");

  if (!cleaned) return "";

  return cityAliases[cleaned.toLowerCase()] ||
    cleaned.replace(/\b\w/g, letter => letter.toUpperCase());
}

function minimumExperience(experience) {
  const value = String(experience || "").toLowerCase();

  if (value.includes("fresher") || value.includes("intern")) {
    return 0;
  }

  const numbers = value.match(/\d+/g);

  return numbers ? Math.min(...numbers.map(Number)) : null;
}

function isFresher(job) {
  const years = minimumExperience(job.experience);
  return years !== null && years <= 1;
}

function normalizeUrl(url) {
  if (!url) return "";

  try {
    const parsed = new URL(url);

    ["fbclid", "gclid"].forEach(key => {
      parsed.searchParams.delete(key);
    });

    [...parsed.searchParams.keys()].forEach(key => {
      if (key.toLowerCase().startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    });

    parsed.hash = "";
    parsed.pathname = parsed.pathname.replace(/\/+$/, "");

    return parsed.toString();
  } catch {
    return String(url).trim();
  }
}

function deduplicateJobs(jobs) {
  const seen = new Set();

  return jobs.filter(job => {
    const key = [
      String(job.company || "").trim().toLowerCase(),
      String(job.title || "").trim().toLowerCase(),
      normalizeCity(job.city).toLowerCase(),
      normalizeUrl(job.url)
    ].join("|");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

function populateCityFilter(jobs) {
  const cities = [...new Set(jobs.map(job => normalizeCity(job.city)))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  cityFilter.innerHTML = '<option value="">All locations</option>';

  cities.forEach(city => {
    const option = document.createElement("option");
    option.value = city;
    option.textContent = city;
    cityFilter.appendChild(option);
  });
}

function formatDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return String(dateValue);

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function createJobCard(job) {
  const article = document.createElement("article");
  article.className = "job-card";

  const top = document.createElement("div");
  top.className = "job-card-top";

  const company = document.createElement("span");
  company.className = "company-name";
  company.textContent = job.company || "Company not specified";

  const type = document.createElement("span");
  type.className = "job-type";
  type.textContent = "Fresher friendly";

  top.append(company, type);

  const title = document.createElement("h3");
  title.textContent = job.title || "Untitled role";

  const meta = document.createElement("div");
  meta.className = "job-meta";

  const location = document.createElement("span");
  location.textContent = `📍 ${normalizeCity(job.city) || "Location not specified"}`;

  const experience = document.createElement("span");
  experience.textContent = `💼 ${job.experience || "Experience not specified"}`;

  meta.append(location, experience);

  const footer = document.createElement("div");
  footer.className = "job-card-footer";

  const posted = document.createElement("span");
  posted.className = "posted-date";
  posted.textContent = `Posted: ${formatDate(job.posted_on)}`;

  footer.appendChild(posted);

  if (job.url) {
    try {
      const url = new URL(job.url);

      if (url.protocol === "http:" || url.protocol === "https:") {
        const apply = document.createElement("a");
        apply.className = "apply-link";
        apply.href = url.href;
        apply.target = "_blank";
        apply.rel = "noopener noreferrer";
        apply.textContent = "View job ↗";
        footer.appendChild(apply);
      }
    } catch {
      // Ignore invalid job URLs.
    }
  }

  article.append(top, title, meta, footer);

  return article;
}

function renderJobs() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedCity = cityFilter.value;

  const filteredJobs = allJobs.filter(job => {
    const matchesSearch = [
      job.title,
      job.company,
      job.city,
      job.experience
    ].some(value => String(value || "").toLowerCase().includes(searchTerm));

    const matchesCity = !selectedCity ||
      normalizeCity(job.city) === selectedCity;

    return matchesSearch && matchesCity;
  });

  jobList.replaceChildren();

  filteredJobs.forEach(job => {
    jobList.appendChild(createJobCard(job));
  });

  resultsCount.textContent =
    `${filteredJobs.length} ${filteredJobs.length === 1 ? "opportunity" : "opportunities"} found`;

  emptyState.hidden = filteredJobs.length !== 0;
  jobList.hidden = filteredJobs.length === 0;
}

async function initializeJobFeed() {
  try {
    const response = await fetch(JOBS_URL);

    if (!response.ok) {
      throw new Error(`Could not load jobs: HTTP ${response.status}`);
    }

    const jobs = await response.json();

    if (!Array.isArray(jobs)) {
      throw new Error("The jobs dataset must be a JSON array.");
    }

    allJobs = deduplicateJobs(jobs.filter(isFresher));

    populateCityFilter(allJobs);

    jobCount.textContent = allJobs.length;

    renderJobs();
  } catch (error) {
    console.error("Job feed error:", error);

    jobCount.textContent = "—";
    resultsCount.textContent = "Unable to load jobs";

    jobList.replaceChildren();

    const message = document.createElement("p");
    message.className = "loading-message";
    message.textContent =
      "We couldn't load the job listings. Please run the project using a local web server and try again.";

    jobList.appendChild(message);
  }
}

searchInput.addEventListener("input", renderJobs);
cityFilter.addEventListener("change", renderJobs);

clearFiltersButton.addEventListener("click", () => {
  searchInput.value = "";
  cityFilter.value = "";
  renderJobs();
});

initializeJobFeed();