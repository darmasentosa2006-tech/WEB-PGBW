// SEARCH FUNCTION
const searchInput = document.querySelector(".search-box input");

searchInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        const keyword = searchInput.value.toLowerCase().trim();

        if (keyword === "") {
            return;
        }

        const sections = {
            "merchandise": "#merchandise",
            "games": "#games",
            "about": "#about"
        };

        const target = sections[keyword];

        if (target) {
            document.querySelector(target).scrollIntoView({
                behavior: "smooth"
            });
        } else {
            alert("Halaman atau bagian tidak ditemukan!");
        }
    }
});

// ABOUT LOGO SCROLL ANIMATION
const aboutLogo = document.querySelector(".about-logo");

let lastScrollY = window.scrollY;
let scrollDirection = "down";

// Mendeteksi arah scroll
window.addEventListener("scroll", () => {
    const currentScrollY = window.scrollY;

    if (currentScrollY > lastScrollY) {
        scrollDirection = "down";
    } else if (currentScrollY < lastScrollY) {
        scrollDirection = "up";
    }

    lastScrollY = currentScrollY;
}, { passive: true });

// Mendeteksi logo ketika masuk layar
const logoObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            aboutLogo.classList.remove(
                "is-visible",
                "from-top",
                "from-bottom"
            );

            if (scrollDirection === "down") {
                aboutLogo.classList.add("from-bottom");
            } else {
                aboutLogo.classList.add("from-top");
            }

            requestAnimationFrame(() => {
                aboutLogo.classList.add("is-visible");
            });
        } else {
            aboutLogo.classList.remove("is-visible");
        }
    });
}, {
    threshold: 0.2
});

logoObserver.observe(aboutLogo);