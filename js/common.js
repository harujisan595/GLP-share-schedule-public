// Common logic for header and UI effects
document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.header-container');
    
    // Handle Scroll for Header - Subtle Shadow and compact size
    window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    console.log("Share Schedule UI Initialized.");
});