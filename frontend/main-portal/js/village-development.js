function initializeVillageDevelopment() {

    /*
     * POLAVARAM VILLAGE DEVELOPMENT
     * PUBLIC WEBSITE
     *
     * Project 2: Public Read-Only API
     * Project 1: President Management Portal
     */

    /* =====================================================
       API CONFIGURATION
    ===================================================== */

    const PUBLIC_API_URL =
        "https://script.google.com/macros/s/AKfycbweJ6DMtMbx5THqFsGrwV1sz7z4zvUu29_23qcd3iUEkDIhaBI4ZIPuYWjCYqoFXcMn4g/exec";

    const MANAGEMENT_URL =
        "https://script.google.com/macros/s/AKfycbwa3AoC1rgwtPaEh8TV2t8CeB8w3JbL7L-nVmRULUnTD9SjDAnwbTWDoqes7w19iwhd/exec";


    /* =====================================================
       DOM REFERENCES
    ===================================================== */

    const getElement = id =>
        document.getElementById(id);

    const roleSelection =
        getElement("roleSelection");

    const publicView =
        getElement("publicView");


    /* =====================================================
       APPLICATION STATE
    ===================================================== */

    let projects = [];

    let activeFilter = "All";

    let publicDataLoaded = false;


    /* =====================================================
       ROLE SELECTION
    ===================================================== */

    getElement("userButton").addEventListener("click", () => {

        showPublicView();

        loadPublicProjects();

        loadEmploymentSchemeData();

    });


    getElement("adminButton").addEventListener("click", () => {

        if (!MANAGEMENT_URL.startsWith("https://")) {

            alert(
                "President Management URL has not been configured."
            );

            return;

        }

        window.open(
            MANAGEMENT_URL,
            "_blank",
            "noopener"
        );

    });


    getElement("publicBackButton")
        .addEventListener("click", showRoleSelection);


    function showPublicView() {

        roleSelection.classList.add("hidden");

        publicView.classList.remove("hidden");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    }


    function showRoleSelection() {

        publicView.classList.add("hidden");

        roleSelection.classList.remove("hidden");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    }


    /* =====================================================
       JSONP PUBLIC API HELPER
    ===================================================== */

    function requestPublicData(action, onSuccess, onError) {

        if (!PUBLIC_API_URL.startsWith("https://")) {

            onError("Public API URL is not configured.");

            return;

        }

        const callbackName =
            "polavaramCallback_" +
            Date.now() +
            "_" +
            Math.floor(Math.random() * 1000000);


        const script =
            document.createElement("script");

        script.id = "api-" + callbackName;

        let completed = false;

        let timeoutId = null;


        function cleanup() {

            if (timeoutId !== null) {

                window.clearTimeout(timeoutId);

            }

            delete window[callbackName];

            script.remove();

        }


        function fail(message) {

            if (completed) return;

            completed = true;

            cleanup();

            onError(message);

        }


        window[callbackName] = data => {

            if (completed) return;

            completed = true;

            cleanup();


            if (!data || data.success !== true) {

                onError(
                    data && data.message
                        ? data.message
                        : "The public service returned an invalid response."
                );

                return;

            }


            onSuccess(data);

        };


        script.onerror = () => {

            fail(
                "Unable to connect to the public information service."
            );

        };


        timeoutId = window.setTimeout(() => {

            fail(
                "The public information service took too long to respond."
            );

        }, 20000);


        script.src =
            PUBLIC_API_URL +
            "?action=" +
            encodeURIComponent(action) +
            "&callback=" +
            encodeURIComponent(callbackName) +
            "&_=" +
            Date.now();


        document.head.appendChild(script);

    }


    /* =====================================================
       PUBLIC DEVELOPMENT PROJECTS
    ===================================================== */

    function loadPublicProjects() {

        const container =
            getElement("publicProjectList");

        container.textContent =
            "Loading published projects…";


        requestPublicData(

            "publicProjects",

            data => {

                if (!Array.isArray(data.projects)) {

                    projects = [];

                    container.textContent =
                        "The public service returned invalid project information.";

                    updateProjectSummary();

                    console.error(
                        "Invalid projects response:",
                        data
                    );

                    return;

                }


                projects = data.projects.map(project => ({

                    ...project,

                    photo: project.photoUrl || "",

                    start: project.startDate || "",

                    end: project.completionDate || ""

                }));


                renderPublicProjects();

            },


            message => {

                projects = [];

                container.textContent =
                    "Unable to load published projects. " + message;

                updateProjectSummary();

                console.error(
                    "Public Projects API error:",
                    message
                );

            }

        );

    }


    /* =====================================================
       PROJECT FILTER
    ===================================================== */

    getElement("projectFilter")
        .addEventListener("change", event => {

            activeFilter = event.target.value;

            renderPublicProjects();

        });


    /* =====================================================
       PROJECT SUMMARY
    ===================================================== */

    function updateProjectSummary() {

        const ongoing = projects.filter(

            project =>

                String(project.status || "")
                    .toLowerCase() === "ongoing"

        ).length;


        const completed = projects.filter(

            project =>

                String(project.status || "")
                    .toLowerCase() === "completed"

        ).length;


        getElement("totalProjects").textContent =
            projects.length;

        getElement("ongoingProjects").textContent =
            ongoing;

        getElement("completedProjects").textContent =
            completed;

    }


    /* =====================================================
       PUBLIC PROJECT CARDS
    ===================================================== */

    function renderPublicProjects() {

        const container =
            getElement("publicProjectList");

        container.replaceChildren();

        updateProjectSummary();


        const filtered = projects.filter(project => {

            return (

                activeFilter === "All" ||

                project.status === activeFilter

            );

        });


        if (!filtered.length) {

            const empty =
                document.createElement("div");

            empty.className =
                "empty-projects";


            const icon =
                document.createElement("div");

            icon.className = "empty-icon";

            icon.textContent = "🏗️";


            const title =
                document.createElement("h3");

            title.textContent =
                "No Projects Available";


            const message =
                document.createElement("p");

            message.textContent =
                "Village development project information will appear here when it is officially published.";


            empty.append(
                icon,
                title,
                message
            );

            container.appendChild(empty);

            return;

        }


        filtered.forEach(project => {

            const card =
                document.createElement("article");

            card.className =
                "project-card";


            /* PROJECT PHOTO */

            if (project.photo) {

                const image =
                    document.createElement("img");

                image.className =
                    "project-photo";

                image.src = project.photo;

                image.alt =
                    project.name ||
                    "Village development project";

                image.loading = "lazy";


                image.onerror = () => {

                    image.remove();

                };


                card.appendChild(image);

            }


            /* PROJECT CONTENT */

            const content =
                document.createElement("div");

            content.className =
                "project-card-content";


            /* PROJECT STATUS */

            const status =
                document.createElement("span");

            status.className =
                "project-status";


            if (project.status === "Completed") {

                status.classList.add(
                    "status-completed"
                );

            }


            if (project.status === "On Hold") {

                status.classList.add(
                    "status-on-hold"
                );

            }


            if (project.status === "Planned") {

                status.classList.add(
                    "status-planned"
                );

            }


            status.textContent =
                project.status || "Not specified";


            /* PROJECT NAME */

            const title =
                document.createElement("h3");

            title.textContent =
                project.name || "Untitled Project";


            /* DESCRIPTION */

            const description =
                document.createElement("p");

            description.textContent =
                project.description || "";


            /* LOCATION */

            const location =
                document.createElement("p");

            location.textContent =
                project.location

                    ? `Location: ${project.location}`

                    : "Location: Not provided";


            /* PROGRESS */

            const progress =
                Math.max(

                    0,

                    Math.min(
                        100,
                        Number(project.progress) || 0
                    )

                );


            const progressText =
                document.createElement("p");

            progressText.textContent =
                `Progress: ${progress}%`;


            const track =
                document.createElement("div");

            track.className =
                "progress-track";


            const fill =
                document.createElement("div");

            fill.className =
                "progress-fill";

            fill.style.width =
                `${progress}%`;


            track.appendChild(fill);


            /* FULL DETAILS */

            const detailsButton =
                document.createElement("button");

            detailsButton.className =
                "details-button";

            detailsButton.type = "button";

            detailsButton.textContent =
                "View Full Details ↓";


            const details =
                document.createElement("div");

            details.className =
                "project-details hidden";


            function addDetail(label, value) {

                if (

                    value !== "" &&

                    value !== null &&

                    value !== undefined

                ) {

                    const paragraph =
                        document.createElement("p");

                    paragraph.textContent =
                        `${label}: ${value}`;

                    details.appendChild(paragraph);

                }

            }


            addDetail(
                "Start date",
                project.start
            );


            addDetail(
                "Expected / actual completion",
                project.end
            );


            if (

                project.budget !== "" &&

                project.budget !== null &&

                project.budget !== undefined

            ) {

                addDetail(

                    "Official budget",

                    `₹${Number(project.budget).toLocaleString("en-IN")}`

                );

            }


            detailsButton.addEventListener("click", () => {

                const hidden =
                    details.classList.toggle("hidden");

                detailsButton.textContent =

                    hidden

                        ? "View Full Details ↓"

                        : "Hide Full Details ↑";

            });


            content.append(

                status,

                title,

                description,

                location,

                progressText,

                track,

                detailsButton,

                details

            );


            card.appendChild(content);

            container.appendChild(card);

        });

    }


    /* =====================================================
       EMPLOYMENT GUARANTEE SCHEME
    ===================================================== */

    function loadEmploymentSchemeData() {

        setSchemeLoadingState();


        requestPublicData(

            "publicVillageData",

            data => {

                if (

                    !data.scheme ||

                    typeof data.scheme !== "object" ||

                    !Array.isArray(data.monthlyReports) ||

                    !Array.isArray(data.works)

                ) {

                    renderSchemeUnavailable(
                        "The employment API returned an incomplete response."
                    );

                    console.error(
                        "Invalid employment response:",
                        data
                    );

                    return;

                }


                const scheme =
                    data.scheme;

                const monthlyReports =
                    data.monthlyReports;

                const works =
                    data.works;


                renderSchemeSummary(scheme);

                renderMonthlyReports(monthlyReports);

                renderEmploymentWorks(works);


                renderSchemeLastUpdated(

                    scheme.lastUpdated ||

                    data.lastUpdated ||

                    ""

                );


                publicDataLoaded = true;


                console.info(
                    "Employment Scheme data loaded successfully.",
                    {
                        summaryPublished: scheme.published,
                        monthlyReports: monthlyReports.length,
                        villageWorks: works.length
                    }
                );

            },


            message => {

                renderSchemeUnavailable(message);

            }

        );

    }


    /* =====================================================
       SCHEME LOADING STATE
    ===================================================== */

    function setSchemeLoadingState() {

        getElement("schemeWorkers").textContent =
            "Loading…";

        getElement("schemeDays").textContent =
            "Loading…";

        getElement("schemeExpenditure").textContent =
            "Loading…";


        const monthlyContainer =
            getElement("monthlyReportList");

        monthlyContainer.replaceChildren();


        const loadingRow =
            document.createElement("tr");

        const loadingCell =
            document.createElement("td");

        loadingCell.colSpan = 5;

        loadingCell.className =
            "table-empty";

        loadingCell.textContent =
            "Loading published monthly reports…";


        loadingRow.appendChild(loadingCell);

        monthlyContainer.appendChild(loadingRow);


        const workContainer =
            getElement("employmentWorkList");

        workContainer.textContent =
            "Loading published village works…";

    }


    /* =====================================================
       EMPLOYMENT SUMMARY CARDS
    ===================================================== */

    function renderSchemeSummary(scheme) {

        const workers =
            Number(scheme.workers);

        const personDays =
            Number(scheme.personDays);

        const expenditure =
            Number(scheme.expenditure);


        getElement("schemeWorkers").textContent =

            scheme.workers === "" ||

            scheme.workers === null ||

            scheme.workers === undefined

                ? "Not published"

                : Number.isFinite(workers)

                    ? workers.toLocaleString("en-IN")

                    : "Not published";


        getElement("schemeDays").textContent =

            scheme.personDays === "" ||

            scheme.personDays === null ||

            scheme.personDays === undefined

                ? "Not published"

                : Number.isFinite(personDays)

                    ? personDays.toLocaleString("en-IN")

                    : "Not published";


        getElement("schemeExpenditure").textContent =

            scheme.expenditure === "" ||

            scheme.expenditure === null ||

            scheme.expenditure === undefined

                ? "Not published"

                : Number.isFinite(expenditure)

                    ? "₹" + expenditure.toLocaleString("en-IN")

                    : "Not published";

    }


    /* =====================================================
       MONTHLY EMPLOYMENT REPORTS
    ===================================================== */

    function renderMonthlyReports(reports) {

        const container =
            getElement("monthlyReportList");

        container.replaceChildren();


        const publishedReports =
            reports.filter(

                report =>
                    report.published === true

            );


        if (!publishedReports.length) {

            const row =
                document.createElement("tr");

            const cell =
                document.createElement("td");

            cell.colSpan = 5;

            cell.className =
                "table-empty";

            cell.textContent =
                "No monthly employment reports have been published yet.";


            row.appendChild(cell);

            container.appendChild(row);

            return;

        }


        publishedReports.forEach(report => {

            const row =
                document.createElement("tr");


            addTableCell(
                row,
                report.month || "—"
            );


            addTableCell(
                row,
                formatNumber(report.workers)
            );


            addTableCell(
                row,
                formatNumber(report.personDays)
            );


            addTableCell(
                row,
                formatCurrency(report.expenditure)
            );


            addTableCell(
                row,
                report.wageStatus || "Not specified"
            );


            container.appendChild(row);

        });

    }


    function addTableCell(row, value) {

        const cell =
            document.createElement("td");

        cell.textContent = value;

        row.appendChild(cell);

    }


    /* =====================================================
       VILLAGE EMPLOYMENT WORKS
    ===================================================== */

    function renderEmploymentWorks(works) {

        const container =
            getElement("employmentWorkList");

        container.replaceChildren();


        const publishedWorks =
            works.filter(

                work =>
                    work.published === true

            );


        if (!publishedWorks.length) {

            const empty =
                document.createElement("div");

            empty.className =
                "scheme-empty";


            const title =
                document.createElement("h4");

            title.textContent =
                "No Published Works";


            const message =
                document.createElement("p");

            message.textContent =
                "Village employment scheme work details will appear here when officially published.";


            empty.append(
                title,
                message
            );


            container.appendChild(empty);

            return;

        }


        publishedWorks.forEach(work => {

            const card =
                document.createElement("article");

            card.className =
                "employment-work-card";


            const title =
                document.createElement("h4");

            title.textContent =
                work.name ||
                "Village Development Work";


            const location =
                document.createElement("p");

            location.textContent =
                "Location: " +
                (work.location || "Not specified");


            const description =
                document.createElement("p");

            description.textContent =
                work.description ||
                "No additional description provided.";


            const period =
                document.createElement("p");

            period.textContent =
                "Period: " +
                (work.period || "Not specified");


            const progress =
                document.createElement("p");


            if (

                work.progress !== "" &&

                work.progress !== null &&

                work.progress !== undefined

            ) {

                const progressValue =
                    Math.max(

                        0,

                        Math.min(
                            100,
                            Number(work.progress) || 0
                        )

                    );


                progress.textContent =
                    "Progress: " +
                    progressValue +
                    "%";

            }


            const status =
                document.createElement("span");

            status.className =
                "work-status";


            const workStatus =
                work.status || "Not specified";

            status.textContent =
                workStatus;


            const normalizedStatus =
                workStatus.toLowerCase();


            if (normalizedStatus === "completed") {

                status.classList.add("completed");

            } else if (

                normalizedStatus === "in progress" ||

                normalizedStatus === "ongoing"

            ) {

                status.classList.add("in-progress");

            } else if (normalizedStatus === "planned") {

                status.classList.add("planned");

            }


            card.append(

                title,

                location,

                description,

                period

            );


            if (progress.textContent) {

                card.appendChild(progress);

            }


            card.appendChild(status);

            container.appendChild(card);

        });

    }


    /* =====================================================
       NUMBER FORMATTING
    ===================================================== */

    function formatNumber(value) {

        if (

            value === "" ||

            value === null ||

            value === undefined

        ) {

            return "—";

        }


        const number =
            Number(value);


        return Number.isFinite(number)

            ? number.toLocaleString("en-IN")

            : "—";

    }


    /* =====================================================
       CURRENCY FORMATTING
    ===================================================== */

    function formatCurrency(value) {

        if (

            value === "" ||

            value === null ||

            value === undefined

        ) {

            return "—";

        }


        const number =
            Number(value);


        return Number.isFinite(number)

            ? "₹" + number.toLocaleString("en-IN")

            : "—";

    }


    /* =====================================================
       LAST UPDATED
    ===================================================== */

    function renderSchemeLastUpdated(value) {

        const element =
            getElement("schemeLastUpdated");


        if (!value) {

            element.textContent = "";

            return;

        }


        const date =
            new Date(value);


        if (Number.isNaN(date.getTime())) {

            element.textContent = "";

            return;

        }


        element.textContent =

            "Last updated: " +

            date.toLocaleString("en-IN", {

                day: "2-digit",

                month: "short",

                year: "numeric",

                hour: "2-digit",

                minute: "2-digit"

            });

    }


    /* =====================================================
       EMPLOYMENT API ERROR
    ===================================================== */

    function renderSchemeUnavailable(message) {

        getElement("schemeWorkers").textContent =
            "Unavailable";

        getElement("schemeDays").textContent =
            "Unavailable";

        getElement("schemeExpenditure").textContent =
            "Unavailable";


        const monthlyContainer =
            getElement("monthlyReportList");

        monthlyContainer.replaceChildren();


        const row =
            document.createElement("tr");

        const cell =
            document.createElement("td");

        cell.colSpan = 5;

        cell.className =
            "table-empty";

        cell.textContent =
            "Employment reports could not be loaded. Please try again later.";


        row.appendChild(cell);

        monthlyContainer.appendChild(row);


        const workContainer =
            getElement("employmentWorkList");

        workContainer.textContent =
            "Village work information is temporarily unavailable.";


        getElement("schemeLastUpdated").textContent =
            "";


        console.error(
            "Employment Scheme API error:",
            message
        );

    }


    /* =====================================================
       INITIAL PAGE SETUP
    ===================================================== */

    getElement("currentYear").textContent =
        new Date().getFullYear();


    renderPublicProjects();

    renderSchemeSummary({

        workers: "",

        personDays: "",

        expenditure: ""

    });

}


// Works whether this file loads before or after DOMContentLoaded.
if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeVillageDevelopment
    );

} else {

    initializeVillageDevelopment();

}