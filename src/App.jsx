import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import AuthPanel from "./AuthPanel";
import AdminPanel from "./AdminPanel";
import { API_BASE_URL } from "./apiConfig";

const categories = ["All", "Furniture", "Appliances"];

const emptyForm = {
  customerName: "",
  email: "",
  phone: "",
  deliveryAddress: "",
  deliveryDate: "",
};

function formatRupees(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function getLocalDateString() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function App() {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cart, setCart] = useState([]);
  const [tenureByProduct, setTenureByProduct] = useState({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutSuccess, setCheckoutSuccess] = useState("");
  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("renteaseUser") || "null");
    } catch {
      return null;
    }
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [showRentals, setShowRentals] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [rentals, setRentals] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(false);
  const [rentalsError, setRentalsError] = useState("");
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [maintenanceDrafts, setMaintenanceDrafts] = useState({});
  const [maintenanceLoading, setMaintenanceLoading] = useState(false);
  const [maintenanceError, setMaintenanceError] = useState("");
  const [maintenanceNotice, setMaintenanceNotice] = useState("");
  const [maintenanceSubmittingId, setMaintenanceSubmittingId] = useState("");
  const [pickupDrafts, setPickupDrafts] = useState({});
  const [pickupSubmittingId, setPickupSubmittingId] = useState("");
  const [pickupError, setPickupError] = useState("");
  const [pickupNotice, setPickupNotice] = useState("");
  const [extensionDrafts, setExtensionDrafts] = useState({});
  const [extensionSubmittingId, setExtensionSubmittingId] = useState("");
  const [extensionError, setExtensionError] = useState("");
  const [extensionNotice, setExtensionNotice] = useState("");

  const handleAuthExpired = useCallback(() => {
    sessionStorage.removeItem("renteaseToken");
    sessionStorage.removeItem("renteaseUser");
    setAuthUser(null);
    setShowAdmin(false);
    setShowRentals(false);
    setAuthOpen(true);
  }, []);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/products`)
      .then((response) => {
        if (!response.ok) throw new Error("Products load nahi ho paye");
        return response.json();
      })
      .then((data) => {
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(() => {
        setError("Products load nahi hue. Backend chal raha hai?");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!authUser) {
      setRentals([]);
      return;
    }

    const controller = new AbortController();
    setRentalsLoading(true);
    setRentalsError("");

    fetch(`${API_BASE_URL}/api/rentals/mine`, {
      headers: {
        Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
      },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Rental history load nahi hui.");
        }
        return data;
      })
      .then((data) => setRentals(Array.isArray(data.rentals) ? data.rentals : []))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setRentalsError(requestError.message || "Rental history load nahi hui.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRentalsLoading(false);
      });

    return () => controller.abort();
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;

    const controller = new AbortController();
    setMaintenanceLoading(true);
    setMaintenanceError("");

    fetch(`${API_BASE_URL}/api/maintenance/mine`, {
      headers: {
        Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
      },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Maintenance requests load nahi hui.");
        }
        return data;
      })
      .then((data) => {
        setMaintenanceRequests(Array.isArray(data.requests) ? data.requests : []);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setMaintenanceError(requestError.message || "Maintenance requests load nahi hui.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setMaintenanceLoading(false);
      });

    return () => controller.abort();
  }, [authUser]);

  const visibleProducts = useMemo(() => {
    if (category === "All") return products;
    return products.filter((product) => product.category === category);
  }, [products, category]);

  // Keep this function inside App, but outside useMemo, so the product buttons can call it.
  function addToCart(product) {
    const months = Number(
      tenureByProduct[product._id] ?? product.tenureOptions?.[0]
    );

    if (!months) {
      alert("Pehle rental duration chuniye.");
      return;
    }

    if (cart.some((item) => item._id === product._id)) {
      setCheckoutError(`${product.name} is already in your cart.`);
      return;
    }

    setCheckoutError("");
    setCheckoutSuccess("");
    setCart((current) => [
      ...current,
      { ...product, selectedTenure: months },
    ]);
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submitMaintenance(event, rentalId) {
    event.preventDefault();
    const issue = (maintenanceDrafts[rentalId] || "").trim();
    if (!issue) return;

    setMaintenanceSubmittingId(rentalId);
    setMaintenanceError("");
    setMaintenanceNotice("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/maintenance`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
        },
        body: JSON.stringify({ rentalId, issue }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Maintenance request submit nahi hui.");
      }

      setMaintenanceRequests((current) => [data.request, ...current]);
      setMaintenanceDrafts((current) => ({ ...current, [rentalId]: "" }));
      setMaintenanceNotice("Maintenance request submit ho gayi.");
    } catch (requestError) {
      setMaintenanceError(requestError.message || "Maintenance request submit nahi hui.");
    } finally {
      setMaintenanceSubmittingId("");
    }
  }

  async function submitPickupRequest(event, rentalId) {
    event.preventDefault();
    const pickupDate = pickupDrafts[rentalId];
    if (!pickupDate) {
      setPickupError("Pickup date chuniye.");
      return;
    }

    setPickupSubmittingId(rentalId);
    setPickupError("");
    setPickupNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/rentals/${rentalId}/pickup`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
          },
          body: JSON.stringify({ pickupDate }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Pickup request submit nahi hui.");
      }

      setRentals((current) =>
        current.map((rental) =>
          rental._id === rentalId ? data.rental : rental
        )
      );
      setPickupNotice("Pickup request submit ho gayi.");
    } catch (requestError) {
      setPickupError(requestError.message || "Pickup request submit nahi hui.");
    } finally {
      setPickupSubmittingId("");
    }
  }

  async function submitExtensionRequest(event, rentalId) {
    event.preventDefault();
    const months = Number(extensionDrafts[rentalId] || 1);
    if (!Number.isInteger(months) || months < 1 || months > 12) {
      setExtensionError("Extension 1 se 12 poore months ke beech honi chahiye.");
      return;
    }

    setExtensionSubmittingId(rentalId);
    setExtensionError("");
    setExtensionNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/rentals/${rentalId}/extension`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
          },
          body: JSON.stringify({ months }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Extension request submit nahi hui.");
      }

      setRentals((current) =>
        current.map((rental) =>
          rental._id === rentalId ? data.rental : rental
        )
      );
      setExtensionNotice("Extension request admin review ke liye bhej di gayi.");
    } catch (requestError) {
      setExtensionError(requestError.message || "Extension request submit nahi hui.");
    } finally {
      setExtensionSubmittingId("");
    }
  }

  async function handleCheckoutSubmit(event) {
    event.preventDefault();
    setCheckoutError("");
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/rentals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("renteaseToken") || ""}`,
        },
        body: JSON.stringify({
          ...form,
          items: cart.map((item) => ({
            productId: item._id,
            tenureMonths: item.selectedTenure,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Rental request submit nahi hui.");
      }

      setCheckoutSuccess(
        `Rental request submit ho gayi. Reference: ${data.rental._id}`
      );
      setCart([]);
      setForm(emptyForm);
      setCheckoutOpen(false);
    } catch (requestError) {
      setCheckoutError(
        requestError.message || "Request submit nahi hui. Dobara try karein."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const monthlyTotal = cart.reduce(
    (sum, item) => sum + (Number(item.monthlyRent) || 0),
    0
  );
  const depositTotal = cart.reduce(
    (sum, item) => sum + (Number(item.securityDeposit) || 0),
    0
  );

  return (
    <div className="site">
      <header className="topbar">
        <a className="brand" href="#top">
          RentEase<span>.</span>
        </a>
        <nav>
          <a href="#products">Explore rentals</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <a className="nav-button" href="#cart">
          Cart ({cart.length})
        </a>
        {authUser ? (
          <>
            {authUser.role === "admin" && (
              <button
                type="button"
                className="auth-toggle"
                onClick={() => {
                  setShowAdmin((visible) => !visible);
                  setShowRentals(false);
                }}
              >
                Admin dashboard
              </button>
            )}
            <button
              type="button"
              className="auth-toggle"
              onClick={() => setShowRentals((visible) => !visible)}
            >
              My rentals
            </button>
            <button
              type="button"
              className="auth-toggle"
              onClick={() => {
                sessionStorage.removeItem("renteaseToken");
                sessionStorage.removeItem("renteaseUser");
                setAuthUser(null);
                setShowRentals(false);
                setShowAdmin(false);
              }}
            >
              Log out ({authUser.name})
            </button>
          </>
        ) : (
          <button
            type="button"
            className="auth-toggle"
            onClick={() => setAuthOpen((open) => !open)}
          >
            {authOpen ? "Close" : "Log in / Register"}
          </button>
        )}
      </header>

      <main id="top">
        {authOpen && !authUser && (
          <AuthPanel
            onAuthSuccess={(user) => {
              setAuthUser(user);
              setAuthOpen(false);
            }}
          />
        )}

        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">A BETTER WAY TO SETTLE IN</p>
            <h1>
              Make yourself
              <br />
              at home.
            </h1>
            <p className="hero-text">
              Furniture and appliances for as long as you need them. Simple
              monthly plans, delivered to your door.
            </p>
            <a className="primary-button" href="#products">
              Explore the collection
            </a>
            <p className="hero-note">
              Flexible plans · Convenient delivery · Easy living
            </p>
          </div>
          <div className="hero-art">
            <div className="hero-circle">
              <span>
                HOME,
                <br />
                MADE EASY.
              </span>
            </div>
            <div className="hero-caption">Furnish your next chapter.</div>
          </div>
        </section>

        {authUser?.role === "admin" && showAdmin && (
          <AdminPanel
            token={sessionStorage.getItem("renteaseToken") || ""}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {authUser && showRentals && (
          <section className="cart-box rental-history" id="my-rentals">
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2>My rentals</h2>
            {rentalsLoading && <p className="message">Loading your rentals...</p>}
            {rentalsError && <p className="message error">{rentalsError}</p>}
            {maintenanceLoading && <p className="message">Loading maintenance requests...</p>}
            {maintenanceError && <p className="message error">{maintenanceError}</p>}
            {maintenanceNotice && <p className="success-message">{maintenanceNotice}</p>}
            {pickupError && <p className="message error">{pickupError}</p>}
            {pickupNotice && <p className="success-message">{pickupNotice}</p>}
            {extensionError && <p className="message error">{extensionError}</p>}
            {extensionNotice && <p className="success-message">{extensionNotice}</p>}
            {!rentalsLoading && !rentalsError && rentals.length === 0 && (
              <p className="cart-empty">You do not have any rental requests yet.</p>
            )}
            {!rentalsLoading && !rentalsError && rentals.length > 0 && (
              <div className="rental-history-list">
                {rentals.map((rental) => (
                  <article className="rental-history-card" key={rental._id}>
                    <div className="rental-history-heading">
                      <strong>Request {rental._id}</strong>
                      <span className="category-tag">{rental.status}</span>
                    </div>
                    <p>
                      Delivery: {new Date(rental.deliveryDate).toLocaleDateString("en-IN")}
                    </p>
                    <ul>
                      {(rental.items || []).map((item, index) => (
                        <li key={`${item.product?._id || item.product || index}-${index}`}>
                          {item.product?.name || item.productName} · {item.tenureMonths} months
                        </li>
                      ))}
                    </ul>
                    <p>Monthly total: <strong>{formatRupees(rental.monthlyTotal)} / month</strong></p>
                    <p>Deposit: <strong>{formatRupees(rental.depositTotal)}</strong></p>
                    {rental.extensionMonths > 0 && (
                      <p className="extension-status">
                        Approved extension: <strong>{rental.extensionMonths} months</strong>
                      </p>
                    )}
                    {rental.extensionRequest?.status &&
                      rental.extensionRequest.status !== "not_requested" && (
                        <p className="extension-status">
                          Extension request: <strong>{rental.extensionRequest.status}</strong>
                          {rental.extensionRequest.months && ` · ${rental.extensionRequest.months} months`}
                        </p>
                      )}
                    {rental.status === "active" &&
                      rental.extensionRequest?.status !== "pending" && (
                        <form
                          className="extension-form"
                          onSubmit={(event) => submitExtensionRequest(event, rental._id)}
                        >
                          <label htmlFor={`extension-${rental._id}`}>
                            Request more rental time (months)
                          </label>
                          <div className="extension-form-row">
                            <input
                              id={`extension-${rental._id}`}
                              type="number"
                              min="1"
                              max="12"
                              value={extensionDrafts[rental._id] || "1"}
                              onChange={(event) =>
                                setExtensionDrafts((current) => ({
                                  ...current,
                                  [rental._id]: event.target.value,
                                }))
                              }
                              required
                            />
                            <button
                              className="add-to-cart"
                              type="submit"
                              disabled={extensionSubmittingId === rental._id}
                            >
                              {extensionSubmittingId === rental._id
                                ? "Sending..."
                                : "Request extension"}
                            </button>
                          </div>
                        </form>
                      )}
                    {rental.pickupStatus && rental.pickupStatus !== "not_requested" && (
                      <p className="pickup-status">
                        Pickup: <strong>{rental.pickupStatus.replace("_", " ")}</strong>
                        {rental.pickupDate && ` · ${new Date(rental.pickupDate).toLocaleDateString("en-IN")}`}
                      </p>
                    )}
                    {rental.status === "active" &&
                      !["completed", "cancelled"].includes(rental.pickupStatus) && (
                        <form
                          className="pickup-form"
                          onSubmit={(event) => submitPickupRequest(event, rental._id)}
                        >
                          <label htmlFor={`pickup-${rental._id}`}>
                            {rental.pickupStatus === "requested"
                              ? "Change requested pickup date"
                              : "Request a pickup date"}
                          </label>
                          <div className="pickup-form-row">
                            <input
                              id={`pickup-${rental._id}`}
                              type="date"
                              min={getLocalDateString()}
                              value={pickupDrafts[rental._id] || ""}
                              onChange={(event) =>
                                setPickupDrafts((current) => ({
                                  ...current,
                                  [rental._id]: event.target.value,
                                }))
                              }
                              required
                            />
                            <button
                              className="add-to-cart"
                              type="submit"
                              disabled={pickupSubmittingId === rental._id}
                            >
                              {pickupSubmittingId === rental._id
                                ? "Sending..."
                                : "Request pickup"}
                            </button>
                          </div>
                        </form>
                      )}
                    <div className="maintenance-request-list">
                      {maintenanceRequests
                        .filter((request) => String(request.rental?._id || request.rental) === String(rental._id))
                        .map((request) => (
                          <p key={request._id}>
                            Maintenance: <strong>{request.status.replace("_", " ")}</strong> — {request.issue}
                          </p>
                        ))}
                    </div>
                    {rental.status === "active" && (
                      <form
                        className="maintenance-form"
                        onSubmit={(event) => submitMaintenance(event, rental._id)}
                      >
                        <label htmlFor={`maintenance-${rental._id}`}>
                          Report a maintenance issue
                        </label>
                        <textarea
                          id={`maintenance-${rental._id}`}
                          rows="3"
                          maxLength="1000"
                          value={maintenanceDrafts[rental._id] || ""}
                          onChange={(event) =>
                            setMaintenanceDrafts((current) => ({
                              ...current,
                              [rental._id]: event.target.value,
                            }))
                          }
                          placeholder="Describe the issue with your rented item"
                          required
                        />
                        <button
                          className="add-to-cart"
                          type="submit"
                          disabled={maintenanceSubmittingId === rental._id}
                        >
                          {maintenanceSubmittingId === rental._id
                            ? "Sending..."
                            : "Submit maintenance request"}
                        </button>
                      </form>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="catalog" id="products">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE RENT EASE COLLECTION</p>
              <h2>Find your essentials</h2>
            </div>
            <p className="product-count">
              {products.length} items to make home
            </p>
          </div>

          <div className="filters" aria-label="Filter products by category">
            {categories.map((item) => (
              <button
                type="button"
                key={item}
                className={category === item ? "filter active" : "filter"}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {loading && <p className="message">Loading products...</p>}
          {error && <p className="message error">{error}</p>}

          {!loading && !error && (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product._id}>
                  <div className="product-image-wrap">
                    <img src={product.imageUrl} alt={product.name} />
                    <span className="category-tag">{product.category}</span>
                  </div>
                  <div className="product-info">
                    <p className="product-city">{product.city}</p>
                    <h3>{product.name}</h3>
                    <p className="product-description">
                      {product.description}
                    </p>
                    <div className="price-row">
                      <p>
                        <strong>{formatRupees(product.monthlyRent)}</strong> /
                        month
                      </p>
                      <span>
                        Deposit {formatRupees(product.securityDeposit)}
                      </span>
                    </div>
                    <p className="tenure">
                      Plans: {(product.tenureOptions || [])
                        .map((months) => `${months} months`)
                        .join(" · ")}
                    </p>
                    <label
                      className="plan-label"
                      htmlFor={`plan-${product._id}`}
                    >
                      Rental duration
                    </label>
                    <select
                      id={`plan-${product._id}`}
                      className="plan-select"
                      value={
                        tenureByProduct[product._id] ??
                        product.tenureOptions?.[0] ??
                        ""
                      }
                      onChange={(event) =>
                        setTenureByProduct((current) => ({
                          ...current,
                          [product._id]: Number(event.target.value),
                        }))
                      }
                    >
                      {(product.tenureOptions || []).map((months) => (
                        <option key={months} value={months}>
                          {months} months
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="add-to-cart"
                      onClick={() => addToCart(product)}
                      disabled={
                        !product.tenureOptions?.length ||
                        cart.some((item) => item._id === product._id)
                      }
                    >
                      {cart.some((item) => item._id === product._id)
                        ? "Added to cart"
                        : "Add to cart"}
                    </button>
                  </div>
                </article>
              ))}
              {visibleProducts.length === 0 && (
                <p className="message">No products in this category yet.</p>
              )}
            </div>
          )}

          <section className="cart-box" id="cart">
            <p className="eyebrow">YOUR RENTAL CART</p>
            <h2>Your cart ({cart.length})</h2>
            {checkoutSuccess && (
              <p className="success-message">{checkoutSuccess}</p>
            )}
            {cart.length === 0 ? (
              <p className="cart-empty">
                Your cart is empty. Choose a rental plan above.
              </p>
            ) : (
              <>
                <ul className="cart-list">
                  {cart.map((item, index) => (
                    <li key={`${item._id}-${index}`}>
                      <span>
                        {item.name} · {item.selectedTenure} months
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((current) =>
                            current.filter((_, itemIndex) => itemIndex !== index)
                          )
                        }
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <p>
                  Monthly rent estimate: <strong>{formatRupees(monthlyTotal)} / month</strong>
                </p>
                <p>
                  Security deposits: <strong>{formatRupees(depositTotal)}</strong>
                </p>

                {!checkoutOpen && (
                  <button
                    type="button"
                    className="add-to-cart checkout-button"
                    onClick={() => {
                      setCheckoutError("");
                      if (!authUser) {
                        setCheckoutError("Checkout se pehle log in kijiye.");
                        setAuthOpen(true);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                        return;
                      }
                      setCheckoutOpen(true);
                    }}
                  >
                    Continue to checkout
                  </button>
                )}

                {checkoutOpen && (
                  <form className="checkout-form" onSubmit={handleCheckoutSubmit}>
                    <h3>Delivery details</h3>
                    <label>
                      Full name
                      <input
                        name="customerName"
                        value={form.customerName}
                        onChange={updateForm}
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={updateForm}
                        required
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        name="phone"
                        type="tel"
                        value={form.phone}
                        onChange={updateForm}
                        required
                      />
                    </label>
                    <label>
                      Delivery address
                      <textarea
                        name="deliveryAddress"
                        rows="3"
                        value={form.deliveryAddress}
                        onChange={updateForm}
                        required
                      />
                    </label>
                    <label>
                      Preferred delivery date
                      <input
                        name="deliveryDate"
                        type="date"
                        min={getLocalDateString()}
                        value={form.deliveryDate}
                        onChange={updateForm}
                        required
                      />
                    </label>
                    {checkoutError && (
                      <p className="message error">{checkoutError}</p>
                    )}
                    <div className="checkout-actions">
                      <button
                        className="add-to-cart"
                        type="submit"
                        disabled={submitting}
                      >
                        {submitting ? "Submitting..." : "Place rental request"}
                      </button>
                      <button
                        className="cancel-button"
                        type="button"
                        onClick={() => setCheckoutOpen(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>
        </section>

        <section className="how-it-works" id="how-it-works">
          <p className="eyebrow">SIMPLE FROM THE START</p>
          <h2>A few clicks to feel at home.</h2>
          <p>Choose what you need, pick a rental plan, and arrange delivery.</p>
        </section>
      </main>

      <footer>
        <a className="brand" href="#top">
          RentEase<span>.</span>
        </a>
        <p>Rent what you need. Live a little lighter.</p>
      </footer>
    </div>
  );
}

export default App;
