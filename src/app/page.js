"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { serviceService } from "@/services/serviceService";
import { assetUrl } from "@/services/providerService";
import styles from "./page.module.css";

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Discover your service",
    description: "Search the marketplace by service and location to find a professional fit."
  },
  {
    number: "02",
    title: "Compare and book",
    description: "Review provider profiles and service details, then choose the right option."
  },
  {
    number: "03",
    title: "Complete with confidence",
    description: "Keep booking, payment and customer feedback in one connected experience."
  }
];

const PLATFORM_FEATURES = [
  {
    icon: "✓",
    title: "Verified professionals",
    description: "Explore profiles from active, verified providers in the public directory."
  },
  {
    icon: "⇄",
    title: "Compare before you book",
    description: "Use provider comparison to assess available profiles side by side."
  },
  {
    icon: "◈",
    title: "Clear service pricing",
    description: "See the price and pricing type listed for each service offering."
  },
  {
    icon: "⌑",
    title: "Protected payments",
    description: "ServiQ supports secure payment and escrow workflows for bookings."
  },
  {
    icon: "★",
    title: "Customer reviews",
    description: "Review provider ratings and customer feedback where available."
  },
  {
    icon: "✦",
    title: "AI-assisted discovery",
    description: "Use ServiQ's AI tools to make finding local services easier."
  }
];

function getCategoryIcon(categoryName = "") {
  const name = categoryName.toLowerCase();
  if (name.includes("clean")) return "✦";
  if (name.includes("electric")) return "ϟ";
  if (name.includes("plumb")) return "⌁";
  if (name.includes("air") || name.includes("cool")) return "❄";
  if (name.includes("garden") || name.includes("landscape")) return "❋";
  if (name.includes("paint")) return "◒";
  if (name.includes("carpent") || name.includes("wood")) return "⌂";
  return "✳";
}

function formatPrice(price) {
  if (typeof price?.amount !== "number") return "Price not provided";
  return `${price.currency || "LKR"} ${price.amount.toLocaleString("en-LK")}`;
}

function getResponseItems(response) {
  return Array.isArray(response?.data) ? response.data : [];
}

function getProviderImage(provider) {
  return provider?.profile_image ? assetUrl(provider.profile_image) || provider.profile_image : null;
}

function getProviderName(provider) {
  const candidate = (
    provider?.business_information?.business_name ||
    provider?.business_name ||
    provider?.display_name ||
    provider?.name ||
    null
  );
  const name = typeof candidate === "string" ? candidate.trim() : "";
  if (!name) return provider?.provider_type === "Business" ? "Local business" : "Independent professional";

  const bio = typeof provider?.experience?.bio === "string"
    ? provider.experience.bio.trim().toLowerCase()
    : "";
  const hasServiceDetails =
    (Array.isArray(provider?.service_categories) && provider.service_categories.length > 0) ||
    (Array.isArray(provider?.experience?.skills) && provider.experience.skills.length > 0);

  if (provider?.provider_type === "Individual" && name.toLowerCase() === bio && !hasServiceDetails) {
    return "Independent professional";
  }

  return name;
}

function isProviderVerified(provider) {
  if (typeof provider?.is_verified === "boolean") return provider.is_verified;
  if (typeof provider?.verified === "boolean") return provider.verified;
  if (typeof provider?.verification_status === "string") {
    return provider.verification_status.toLowerCase() === "verified";
  }

  // The public-provider endpoint only returns active, verified profiles.
  return true;
}

function isActiveRoute(pathname, href) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function ProviderPhoto({ provider, name }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = getProviderImage(provider);

  if (!image || imageFailed) {
    return (
      <div className={styles.providerImageFallback} role="img" aria-label={`${name} profile image unavailable`}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="23" r="12" fill="currentColor" />
          <path d="M10 58c1.8-13 9.8-20 22-20s20.2 7 22 20" fill="currentColor" />
        </svg>
      </div>
    );
  }

  return (
    <Image
      src={image}
      alt={`${name} profile`}
      fill
      sizes="(max-width: 700px) 100vw, 33vw"
      unoptimized
      className={styles.providerImage}
      onError={() => setImageFailed(true)}
    />
  );
}

export default function HomePage() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [categoriesRetry, setCategoriesRetry] = useState(0);
  const [providers, setProviders] = useState([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [providersError, setProvidersError] = useState("");
  const [providersRetry, setProvidersRetry] = useState(0);
  const [serviceQuery, setServiceQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchSubmitted, setSearchSubmitted] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let active = true;

    serviceService.getCategories()
      .then((response) => {
        if (response?.success === false) throw new Error(response.message || "Unable to load categories.");
        if (active) setCategories(getResponseItems(response));
      })
      .catch((error) => {
        if (active) setCategoriesError(error?.message || "Unable to load service categories.");
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoriesRetry]);

  useEffect(() => {
    let active = true;

    serviceService.getPublicProviders()
      .then((response) => {
        if (response?.success === false) throw new Error(response.message || "Unable to load providers.");
        if (active) setProviders(getResponseItems(response));
      })
      .catch((error) => {
        if (active) setProvidersError(error?.message || "Unable to load featured professionals.");
      })
      .finally(() => {
        if (active) setProvidersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [providersRetry]);

  function retryCategories() {
    setCategoriesLoading(true);
    setCategoriesError("");
    setCategoriesRetry((retry) => retry + 1);
  }

  function retryProviders() {
    setProvidersLoading(true);
    setProvidersError("");
    setProvidersRetry((retry) => retry + 1);
  }

  async function handleSearch(event) {
    event.preventDefault();
    const q = serviceQuery.trim();
    const location = locationQuery.trim();

    if (!q && !location) {
      setSearchSubmitted(true);
      setSearchError("Enter a service or location to search.");
      setSearchResults([]);
      return;
    }

    setSearchSubmitted(true);
    setSearchLoading(true);
    setSearchError("");

    try {
      const response = await serviceService.getServices({
        ...(q ? { q } : {}),
        ...(location ? { location } : {}),
        page: 1,
        limit: 6
      });
      if (response?.success === false) throw new Error(response.message || "Search is unavailable.");
      setSearchResults(getResponseItems(response));
    } catch (error) {
      setSearchResults([]);
      setSearchError(error?.message || "Unable to search services right now. Please try again.");
    } finally {
      setSearchLoading(false);
    }
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  function getNavLinkProps(href) {
    const active = isActiveRoute(pathname || "/", href);
    return {
      className: `${styles.navLink}${active ? ` ${styles.navLinkActive}` : ""}`,
      "aria-current": active ? "page" : undefined
    };
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand} aria-label="ServiQ home" onClick={closeMobileMenu}>
            <Image src="/images/serviQ.png" alt="" width={38} height={38} priority className={styles.brandMark} />
            <span>Servi<span className={styles.brandAccent}>Q</span></span>
          </Link>

          <button
            type="button"
            className={styles.menuToggle}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav
            id="primary-navigation"
            className={`${styles.navigation} ${mobileMenuOpen ? styles.navigationOpen : ""}`}
            aria-label="Main navigation"
          >
            <Link href="/" {...getNavLinkProps("/")} onClick={closeMobileMenu}>Home</Link>
            <Link href="/customer/services" {...getNavLinkProps("/customer/services")} onClick={closeMobileMenu}>Explore Services</Link>
            <Link href="/customer/compare" {...getNavLinkProps("/customer/compare")} onClick={closeMobileMenu}>Compare Providers</Link>
            <a href="#how-it-works" className={styles.navLink} onClick={closeMobileMenu}>How It Works</a>
            <Link href="/register?role=provider" className={styles.navLink} onClick={closeMobileMenu}>Become a Provider</Link>
            <div className={styles.mobileActions}>
              <Link href="/login" className={styles.loginButton} onClick={closeMobileMenu}>Login</Link>
              <Link href="/register" className={styles.accountButton} onClick={closeMobileMenu}>Get Started</Link>
            </div>
          </nav>

          <div className={styles.desktopActions}>
            <Link href="/login" className={styles.loginButton}>Login</Link>
            <Link href="/register" className={styles.accountButton}>Get Started</Link>
          </div>
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}><span className={styles.eyebrowSparkle}>✦</span> Local services, made simpler</span>
            <h1 id="hero-heading">Find the Right Professional for Every Job.</h1>
            <p className={styles.heroDescription}>
              Discover trusted local professionals, compare services and book with confidence through ServiQ.
            </p>

            <form className={styles.searchForm} onSubmit={handleSearch} role="search">
              <label className={styles.searchField}>
                <span className={styles.fieldLabel}>What service do you need?</span>
                <span className={styles.inputWrap}>
                  <span className={styles.inputIcon} aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    value={serviceQuery}
                    onChange={(event) => setServiceQuery(event.target.value)}
                    placeholder="e.g. plumbing, cleaning"
                    aria-label="Service"
                  />
                </span>
              </label>
              <span className={styles.searchDivider} aria-hidden="true" />
              <label className={styles.searchField}>
                <span className={styles.fieldLabel}>Where?</span>
                <span className={styles.inputWrap}>
                  <span className={styles.inputIcon} aria-hidden="true">⌖</span>
                  <input
                    type="search"
                    value={locationQuery}
                    onChange={(event) => setLocationQuery(event.target.value)}
                    placeholder="City or area"
                    aria-label="Location"
                  />
                </span>
              </label>
              <button type="submit" className={styles.searchButton} disabled={searchLoading}>
                <span aria-hidden="true">⌕</span>
                {searchLoading ? "Searching..." : "Search"}
              </button>
            </form>

            <div className={styles.heroActions}>
              <Link href="/customer/services" className={styles.primaryButton}>
                Explore Services <span aria-hidden="true">↗</span>
              </Link>
              <span className={styles.heroNote}>Browse real service listings and provider profiles</span>
            </div>

            <div className={styles.trustIndicators} aria-label="Marketplace features">
              <span><span className={styles.trustCheck} aria-hidden="true">✓</span> Verified provider directory</span>
              <span><span className={styles.trustCheck} aria-hidden="true">✓</span> Compare before booking</span>
            </div>
          </div>

          <div className={styles.heroPhoto} role="img" aria-label="Professional home services specialist working in a modern home">
            <div className={styles.photoShade} />
            <div className={styles.photoCaption}>
              <span className={styles.photoCaptionIcon}>✦</span>
              <span><strong>Find help for home and beyond</strong><small>Services from local professionals</small></span>
            </div>
            <span className={styles.photoOrb} aria-hidden="true" />
          </div>
        </div>

        {searchSubmitted && (
          <div className={styles.searchResults} aria-live="polite">
            {searchLoading ? (
              <p className={styles.stateMessage} role="status">Searching service listings...</p>
            ) : searchError ? (
              <div className={styles.stateError} role="alert">
                <p>{searchError}</p>
                {(serviceQuery.trim() || locationQuery.trim()) && (
                  <button type="button" onClick={handleSearch}>Try again</button>
                )}
              </div>
            ) : searchResults.length ? (
              <>
                <div className={styles.resultsHeading}>
                  <div><span className={styles.resultsEyebrow}>Search results</span><h2>Services for your search</h2></div>
                  <button type="button" onClick={() => setSearchSubmitted(false)} aria-label="Close search results">×</button>
                </div>
                <div className={styles.resultGrid}>
                  {searchResults.map((service) => (
                    <Link key={service.id} href={`/customer/services/${encodeURIComponent(service.id)}`} className={styles.resultCard}>
                      <span className={styles.resultCategory}>{service.category?.name || "Service"}</span>
                      <strong>{service.name}</strong>
                      <span className={styles.resultPrice}>{formatPrice(service.price)}</span>
                      <span className={styles.resultAction}>View details <span aria-hidden="true">→</span></span>
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.emptyState}>
                <strong>No matching services found</strong>
                <span>Try another service or location.</span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className={styles.categoriesSection} id="popular-categories" aria-labelledby="categories-heading">
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.sectionEyebrow}>Explore the marketplace</span>
            <h2 id="categories-heading">Popular categories</h2>
            <p>Start with a service category and find the right help for your needs.</p>
          </div>
          <Link href="/customer/services" className={styles.textLink}>Browse all services <span aria-hidden="true">→</span></Link>
        </div>

        {categoriesLoading ? (
          <div className={styles.categoryGrid} role="status" aria-label="Loading service categories">
            {[1, 2, 3, 4].map((item) => <div key={item} className={styles.categorySkeleton} />)}
          </div>
        ) : categoriesError ? (
          <div className={styles.stateError} role="alert">
            <p>{categoriesError}</p>
            <button type="button" onClick={retryCategories}>Retry</button>
          </div>
        ) : categories.length ? (
          <div className={styles.categoryGrid}>
            {categories.slice(0, 8).map((category) => {
              const image = category.image_url || category.icon_url;
              const imageUrl = image ? assetUrl(image) || image : null;
              const categoryName = category.name || category.slug || "Services";
              return (
                <Link
                  key={category.id}
                  href={`/customer/services?category=${encodeURIComponent(categoryName)}`}
                  className={styles.categoryCard}
                >
                  <span className={styles.categoryVisual}>
                    <span className={styles.categoryIcon} aria-hidden="true">{getCategoryIcon(categoryName)}</span>
                    {imageUrl && (
                      <Image src={imageUrl} alt="" fill sizes="(max-width: 700px) 50vw, 25vw" unoptimized className={styles.categoryImage} />
                    )}
                  </span>
                  <span className={styles.categoryName}>{categoryName}</span>
                  <span className={styles.categoryArrow} aria-hidden="true">↗</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyState}><strong>Categories are not available yet.</strong><span>Check back soon to explore services.</span></div>
        )}
      </section>

      <section className={styles.professionalsSection} aria-labelledby="professionals-heading">
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.sectionEyebrow}>Meet the professionals</span>
            <h2 id="professionals-heading">Featured professionals</h2>
            <p>Explore real provider profiles listed on ServiQ.</p>
          </div>
          <Link href="/customer/providerlist" className={styles.textLink}>Explore providers <span aria-hidden="true">→</span></Link>
        </div>

        {providersLoading ? (
          <div className={styles.providerGrid} role="status" aria-label="Loading professionals">
            {[1, 2, 3].map((item) => <div key={item} className={styles.providerSkeleton} />)}
          </div>
        ) : providersError ? (
          <div className={styles.stateError} role="alert">
            <p>{providersError}</p>
            <button type="button" onClick={retryProviders}>Retry</button>
          </div>
        ) : providers.length ? (
          <div className={styles.providerGrid}>
            {providers.slice(0, 3).map((provider) => {
              const providerId = provider.provider_id || provider.id;
              const providerName = getProviderName(provider);
              const rating = Number(provider.rating_average);
              const rawRatingCount = provider.rating_count;
              const ratingCount = Number(rawRatingCount);
              const hasRatingCount = rawRatingCount !== null && rawRatingCount !== undefined &&
                rawRatingCount !== "" && Number.isFinite(ratingCount) && ratingCount >= 0;
              const hasRating = hasRatingCount && ratingCount > 0 &&
                Number.isFinite(rating) && rating >= 0 && rating <= 5;
              const serviceCategories = Array.isArray(provider.service_categories)
                ? provider.service_categories.map((item) => item?.name).filter(Boolean)
                : [];
              const providerHref = providerId
                ? `/customer/providerlist?providerId=${encodeURIComponent(providerId)}`
                : "/customer/providerlist";
              const verified = isProviderVerified(provider);
              return (
                <article key={providerId} className={styles.providerCard}>
                  <div className={styles.providerImageWrap}>
                    <ProviderPhoto provider={provider} name={providerName} />
                    {verified && <span className={styles.verifiedBadge}><span aria-hidden="true">✓</span> Verified</span>}
                  </div>
                  <div className={styles.providerInfo}>
                    <div className={styles.providerTitleRow}>
                      <h3>{providerName}</h3>
                      {hasRating && (
                        <span className={styles.rating}><span aria-hidden="true">★</span> {rating.toFixed(1)}</span>
                      )}
                    </div>
                    <p className={styles.providerType}>{provider.provider_type || "Provider type unavailable"}</p>
                    {serviceCategories.length ? (
                      <p className={styles.providerServices}>
                        {serviceCategories.slice(0, 2).join(" · ")}
                      </p>
                    ) : (
                      <p className={styles.providerServices}>Service categories not listed</p>
                    )}
                    <p className={styles.reviewCount}>
                      {hasRatingCount
                        ? ratingCount === 0
                          ? "No reviews yet"
                          : `${ratingCount} customer ${ratingCount === 1 ? "review" : "reviews"}`
                        : "Review count unavailable"}
                    </p>
                    <Link href={providerHref} className={styles.providerLink}>Explore provider <span aria-hidden="true">→</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyState}><strong>No professionals to feature yet.</strong><span>Browse the provider directory to discover available profiles.</span></div>
        )}
      </section>

      <section className={styles.howSection} id="how-it-works" aria-labelledby="how-heading">
        <div className={styles.centeredHeader}>
          <span className={styles.sectionEyebrow}>A clearer way to get things done</span>
          <h2 id="how-heading">How ServiQ works</h2>
          <p>From finding a service to completing a booking, the next step stays clear.</p>
        </div>
        <div className={styles.stepsGrid}>
          {HOW_IT_WORKS.map((step) => (
            <article key={step.number} className={styles.stepCard}>
              <span className={styles.stepNumber}>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.whySection} aria-labelledby="why-heading">
        <div className={styles.whyIntro}>
          <span className={styles.sectionEyebrow}>Built around confidence</span>
          <h2 id="why-heading">A better way to find local help.</h2>
          <p>Discover services and professionals with tools designed to make each choice more informed.</p>
          <Link href="/customer/services" className={styles.textLink}>Explore ServiQ <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.featureGrid}>
          {PLATFORM_FEATURES.map((feature) => (
            <article key={feature.title} className={styles.featureItem}>
              <span className={styles.featureIcon} aria-hidden="true">{feature.icon}</span>
              <div><h3>{feature.title}</h3><p>{feature.description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.providerCta} aria-labelledby="provider-cta-heading">
        <div className={styles.providerCtaCopy}>
          <span className={styles.ctaEyebrow}>For skilled professionals</span>
          <h2 id="provider-cta-heading">Your expertise deserves to be discovered.</h2>
          <p>Join ServiQ to showcase your services and connect with customers looking for local help.</p>
          <Link href="/register?role=provider" className={styles.lightButton}>Become a Provider <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.providerCtaMark} aria-hidden="true">S<span>Q</span></div>
      </section>

      <section className={styles.finalCta} aria-labelledby="final-cta-heading">
        <span className={styles.sectionEyebrow}>Ready when you are</span>
        <h2 id="final-cta-heading">Your next great service experience starts here.</h2>
        <p>Explore local services and find a professional who fits your needs.</p>
        <Link href="/customer/services" className={styles.primaryButton}>Explore Services <span aria-hidden="true">↗</span></Link>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerMain}>
          <div className={styles.footerBrandBlock}>
            <Link href="/" className={styles.brand} aria-label="ServiQ home">
              <Image src="/images/serviQ.png" alt="" width={34} height={34} className={styles.brandMark} />
              <span>Servi<span className={styles.brandAccent}>Q</span></span>
            </Link>
            <p>Find local professionals. Book with confidence.</p>
          </div>
          <div className={styles.footerColumn}>
            <h2>Explore</h2>
            <Link href="/customer/services">Services</Link>
            <Link href="/customer/compare">Compare providers</Link>
            <a href="#how-it-works">How it works</a>
          </div>
          <div className={styles.footerColumn}>
            <h2>Your account</h2>
            <Link href="/customer/dashboard">Customer portal</Link>
            <Link href="/login">Login</Link>
            <Link href="/register">Get started</Link>
          </div>
          <div className={styles.footerColumn}>
            <h2>For professionals</h2>
            <Link href="/register?role=provider">Become a provider</Link>
            <Link href="/provider/dashboard">Provider portal</Link>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} ServiQ. All rights reserved.</span>
          <span>Local services, connected.</span>
        </div>
      </footer>
    </main>
  );
}
