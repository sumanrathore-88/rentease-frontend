import { useEffect, useState } from "react";
import { API_BASE_URL } from "./apiConfig";

const statuses = ["pending", "active", "returned", "cancelled"];
const maintenanceStatuses = ["open", "in_progress", "resolved", "cancelled"];
const emptyProductForm = {
  name: "",
  city: "Bengaluru",
  category: "Furniture",
  description: "",
  imageUrl: "",
  monthlyRent: "",
  securityDeposit: "",
  tenureOptions: "3, 6, 12",
};
const emptyAreaForm = { city: "", state: "", pincodes: "" };

function formatRupees(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export default function AdminPanel({ token, onAuthExpired }) {
  const [activeTab, setActiveTab] = useState("rentals");
  const [rentals, setRentals] = useState([]);
  const [products, setProducts] = useState([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [serviceAreas, setServiceAreas] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [pickupDateDrafts, setPickupDateDrafts] = useState({});
  const [pickupStatusDrafts, setPickupStatusDrafts] = useState({});
  const [savingProduct, setSavingProduct] = useState(false);
  const [editingProductId, setEditingProductId] = useState("");
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [serviceAreaForm, setServiceAreaForm] = useState(emptyAreaForm);
  const [editingAreaId, setEditingAreaId] = useState("");
  const [savingArea, setSavingArea] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      setLoading(true);
      setError("");
      setNotice("");

      try {
        const endpoint = activeTab === "analytics"
          ? "overview"
          : activeTab === "serviceAreas"
            ? "service-areas/admin"
            : activeTab;
        const url = activeTab === "serviceAreas"
          ? `${API_BASE_URL}/api/${endpoint}`
          : `${API_BASE_URL}/api/admin/${endpoint}`;
        const response = await fetch(
          url,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }
        );
        if (response.status === 401) {
          onAuthExpired?.();
          throw new Error("Login expired. Please log in again.");
        }
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || `Could not load ${endpoint}.`);
        }

        if (activeTab === "rentals") {
          setRentals(Array.isArray(data.rentals) ? data.rentals : []);
        } else if (activeTab === "products") {
          setProducts(Array.isArray(data.products) ? data.products : []);
        } else if (activeTab === "maintenance") {
          setMaintenanceRequests(Array.isArray(data.requests) ? data.requests : []);
        } else if (activeTab === "serviceAreas") {
          setServiceAreas(Array.isArray(data.areas) ? data.areas : []);
        } else {
          setOverview(data);
        }
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          setError(requestError.message || "Could not load admin data.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadData();
    return () => controller.abort();
  }, [activeTab, token, onAuthExpired]);

  async function updateRentalStatus(rentalId, status) {
    setUpdatingId(rentalId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/rentals/${rentalId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Status update failed.");

      setRentals((current) =>
        current.map((rental) =>
          rental._id === rentalId ? data.rental : rental
        )
      );
      setNotice("Rental status updated.");
    } catch (requestError) {
      setError(requestError.message || "Status update failed.");
    } finally {
      setUpdatingId("");
    }
  }

  async function updatePickup(rental, event) {
    event.preventDefault();
    const pickupStatus =
      pickupStatusDrafts[rental._id] ||
      (rental.pickupStatus === "requested" ? "scheduled" : rental.pickupStatus);
    const pickupDate =
      pickupDateDrafts[rental._id] ||
      (rental.pickupDate ? new Date(rental.pickupDate).toISOString().slice(0, 10) : "");

    if (pickupStatus === "scheduled" && !pickupDate) {
      setError("Choose a pickup date before scheduling.");
      return;
    }

    setUpdatingId(rental._id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/rentals/${rental._id}/pickup`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ pickupDate, pickupStatus }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Pickup update failed.");

      setRentals((current) =>
        current.map((item) => (item._id === rental._id ? data.rental : item))
      );
      setNotice("Pickup schedule updated.");
    } catch (requestError) {
      setError(requestError.message || "Pickup update failed.");
    } finally {
      setUpdatingId("");
    }
  }

  async function reviewExtension(rentalId, status) {
    setUpdatingId(rentalId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/rentals/${rentalId}/extension`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Extension review failed.");
      }

      setRentals((current) =>
        current.map((rental) =>
          rental._id === rentalId ? data.rental : rental
        )
      );
      setNotice(`Extension request ${status}.`);
    } catch (requestError) {
      setError(requestError.message || "Extension review failed.");
    } finally {
      setUpdatingId("");
    }
  }

  async function updateMaintenanceStatus(requestId, status) {
    setUpdatingId(requestId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/maintenance/${requestId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Status update failed.");

      setMaintenanceRequests((current) =>
        current.map((request) =>
          request._id === requestId ? data.request : request
        )
      );
      setNotice("Maintenance request status updated.");
    } catch (requestError) {
      setError(requestError.message || "Status update failed.");
    } finally {
      setUpdatingId("");
    }
  }

  function updateProductForm(event) {
    const { name, value } = event.target;
    setProductForm((current) => ({ ...current, [name]: value }));
  }

  function startEditingProduct(product) {
    setEditingProductId(product._id);
    setProductForm({
      name: product.name || "",
      city: product.city || "",
      category: product.category || "Furniture",
      description: product.description || "",
      imageUrl: product.imageUrl || "",
      monthlyRent: String(product.monthlyRent ?? ""),
      securityDeposit: String(product.securityDeposit ?? ""),
      tenureOptions: (product.tenureOptions || []).join(", "),
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelProductEdit() {
    setEditingProductId("");
    setProductForm(emptyProductForm);
    setError("");
    setNotice("");
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSavingProduct(true);
    setError("");
    setNotice("");

    const payload = {
      name: productForm.name.trim(),
      city: productForm.city.trim(),
      category: productForm.category,
      description: productForm.description.trim(),
      imageUrl: productForm.imageUrl.trim(),
      monthlyRent: Number(productForm.monthlyRent),
      securityDeposit: Number(productForm.securityDeposit),
      tenureOptions: productForm.tenureOptions
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value) && value > 0),
    };

    try {
      const isEditing = Boolean(editingProductId);
      const endpoint = isEditing
        ? `${API_BASE_URL}/api/admin/products/${editingProductId}`
        : `${API_BASE_URL}/api/admin/products`;
      const response = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Product save nahi hua.");

      if (isEditing) {
        setProducts((current) =>
          current.map((product) =>
            product._id === editingProductId ? data.product : product
          )
        );
      } else {
        setProducts((current) => [data.product, ...current]);
      }

      setNotice(isEditing ? "Product updated." : "Product added.");
      setEditingProductId("");
      setProductForm(emptyProductForm);
    } catch (requestError) {
      setError(requestError.message || "Product save nahi hua.");
    } finally {
      setSavingProduct(false);
    }
  }

  async function toggleAvailability(product) {
    setUpdatingId(product._id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/products/${product._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ available: !product.available }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Availability update failed.");

      setProducts((current) =>
        current.map((item) => (item._id === product._id ? data.product : item))
      );
      setNotice(data.product.available ? "Product is available." : "Product hidden from the catalog.");
    } catch (requestError) {
      setError(requestError.message || "Availability update failed.");
    } finally {
      setUpdatingId("");
    }
  }

  function updateServiceAreaForm(event) {
    const { name, value } = event.target;
    setServiceAreaForm((current) => ({ ...current, [name]: value }));
  }

  function editServiceArea(area) {
    setEditingAreaId(area._id);
    setServiceAreaForm({
      city: area.city || "",
      state: area.state || "",
      pincodes: (area.pincodes || []).join(", "),
    });
    setError("");
    setNotice("");
  }

  function cancelServiceAreaEdit() {
    setEditingAreaId("");
    setServiceAreaForm(emptyAreaForm);
    setError("");
    setNotice("");
  }

  async function saveServiceArea(event) {
    event.preventDefault();
    setSavingArea(true);
    setError("");
    setNotice("");

    const payload = {
      city: serviceAreaForm.city.trim(),
      state: serviceAreaForm.state.trim(),
      pincodes: serviceAreaForm.pincodes
        .split(",")
        .map((pincode) => pincode.trim())
        .filter(Boolean),
    };

    try {
      const isEditing = Boolean(editingAreaId);
      const endpoint = isEditing
        ? `${API_BASE_URL}/api/service-areas/${editingAreaId}`
        : `${API_BASE_URL}/api/service-areas`;
      const response = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Service area save nahi hua.");

      if (isEditing) {
        setServiceAreas((current) =>
          current.map((area) => (area._id === editingAreaId ? data.area : area))
        );
      } else {
        setServiceAreas((current) => [...current, data.area].sort((a, b) => a.city.localeCompare(b.city)));
      }

      setNotice(isEditing ? "Service area updated." : "Service area added.");
      setEditingAreaId("");
      setServiceAreaForm(emptyAreaForm);
    } catch (requestError) {
      setError(requestError.message || "Service area save nahi hua.");
    } finally {
      setSavingArea(false);
    }
  }

  async function toggleServiceArea(area) {
    setUpdatingId(area._id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/service-areas/${area._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ active: !area.active }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Service area update failed.");

      setServiceAreas((current) =>
        current.map((item) => (item._id === area._id ? data.area : item))
      );
      setNotice(data.area.active ? "City is active." : "City deactivated.");
    } catch (requestError) {
      setError(requestError.message || "Service area update failed.");
    } finally {
      setUpdatingId("");
    }
  }

  const pendingCount = rentals.filter((rental) => rental.status === "pending").length;
  const activeCount = rentals.filter((rental) => rental.status === "active").length;

  return (
    <section className="admin-panel">
      <p className="eyebrow">RENTEASE ADMIN</p>
      <h2>Manage your platform</h2>

      <div className="admin-tabs">
        <button
          type="button"
          className={activeTab === "rentals" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveTab("rentals")}
        >
          Rental requests
        </button>
        <button
          type="button"
          className={activeTab === "products" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveTab("products")}
        >
          Products & inventory
        </button>
        <button
          type="button"
          className={activeTab === "maintenance" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveTab("maintenance")}
        >
          Maintenance
        </button>
        <button
          type="button"
          className={activeTab === "analytics" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveTab("analytics")}
        >
          Analytics
        </button>
        <button
          type="button"
          className={activeTab === "serviceAreas" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveTab("serviceAreas")}
        >
          Service areas
        </button>
      </div>

      {error && <p className="message error">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}
      {loading && <p className="message">Loading...</p>}

      {!loading && activeTab === "rentals" && (
        <>
          <div className="admin-summary">
            <div><span>All requests</span><strong>{rentals.length}</strong></div>
            <div><span>Pending</span><strong>{pendingCount}</strong></div>
            <div><span>Active</span><strong>{activeCount}</strong></div>
          </div>
          {rentals.length === 0 ? (
            <p className="cart-empty">There are no rental requests yet.</p>
          ) : (
            <div className="admin-rental-list">
              {rentals.map((rental) => (
                <article className="admin-rental-card" key={rental._id}>
                  <div className="admin-rental-heading">
                    <div>
                      <strong>Request {rental._id}</strong>
                      <p>{rental.user?.name || rental.customerName || "Customer"}</p>
                      <p>{rental.user?.email || rental.email || ""}</p>
                    </div>
                    <label className="admin-status-control">
                      Status
                      <select
                        value={rental.status}
                        disabled={updatingId === rental._id}
                        onChange={(event) => updateRentalStatus(rental._id, event.target.value)}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p>Delivery: {new Date(rental.deliveryDate).toLocaleDateString("en-IN")}</p>
                  {rental.pickupStatus && rental.pickupStatus !== "not_requested" && (
                    <div className="admin-pickup-control">
                      <p>
                        Pickup request: <strong>{rental.pickupStatus.replace("_", " ")}</strong>
                        {rental.pickupDate && ` · ${new Date(rental.pickupDate).toLocaleDateString("en-IN")}`}
                      </p>
                      {!['completed', 'cancelled'].includes(rental.pickupStatus) && (
                        <form onSubmit={(event) => updatePickup(rental, event)}>
                          <label>
                            Confirm pickup date
                            <input
                              type="date"
                              min={new Date().toISOString().slice(0, 10)}
                              value={
                                pickupDateDrafts[rental._id] ??
                                (rental.pickupDate
                                  ? new Date(rental.pickupDate).toISOString().slice(0, 10)
                                  : "")
                              }
                              onChange={(event) =>
                                setPickupDateDrafts((current) => ({
                                  ...current,
                                  [rental._id]: event.target.value,
                                }))
                              }
                            />
                          </label>
                          <label>
                            Pickup status
                            <select
                              value={
                                pickupStatusDrafts[rental._id] ||
                                (rental.pickupStatus === "requested"
                                  ? "scheduled"
                                  : rental.pickupStatus)
                              }
                              onChange={(event) =>
                                setPickupStatusDrafts((current) => ({
                                  ...current,
                                  [rental._id]: event.target.value,
                                }))
                              }
                            >
                              <option value="scheduled">Scheduled</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </label>
                          <button
                            className="cancel-button"
                            type="submit"
                            disabled={updatingId === rental._id}
                          >
                            Save pickup update
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                  {rental.extensionRequest?.status === "pending" && (
                    <div className="admin-extension-control">
                      <p>
                        Extension request: <strong>{rental.extensionRequest.months} months</strong>
                      </p>
                      <div className="admin-product-actions">
                        <button
                          className="add-to-cart"
                          type="button"
                          disabled={updatingId === rental._id}
                          onClick={() => reviewExtension(rental._id, "approved")}
                        >
                          Approve extension
                        </button>
                        <button
                          className="cancel-button"
                          type="button"
                          disabled={updatingId === rental._id}
                          onClick={() => reviewExtension(rental._id, "rejected")}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                  <ul className="admin-item-list">
                    {(rental.items || []).map((item, index) => (
                      <li key={`${item.product?._id || item.product || index}-${index}`}>
                        {item.product?.name || item.productName} · {item.tenureMonths} months · {formatRupees(item.monthlyRent)} / month
                      </li>
                    ))}
                  </ul>
                  <div className="admin-totals">
                    <span>Monthly total: <strong>{formatRupees(rental.monthlyTotal)}</strong></span>
                    <span>Deposit: <strong>{formatRupees(rental.depositTotal)}</strong></span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {!loading && activeTab === "maintenance" && (
        <div className="admin-maintenance-list">
          <h3>Maintenance requests ({maintenanceRequests.length})</h3>
          {maintenanceRequests.length === 0 ? (
            <p className="cart-empty">There are no maintenance requests yet.</p>
          ) : (
            maintenanceRequests.map((request) => (
              <article className="admin-maintenance-card" key={request._id}>
                <div className="admin-rental-heading">
                  <div>
                    <strong>Request {request._id}</strong>
                    <p>{request.user?.name || "Customer"}</p>
                    <p>{request.user?.email || ""}</p>
                  </div>
                  <label className="admin-status-control">
                    Status
                    <select
                      value={request.status}
                      disabled={updatingId === request._id}
                      onChange={(event) =>
                        updateMaintenanceStatus(request._id, event.target.value)
                      }
                    >
                      {maintenanceStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replace("_", " ").replace(/^./, (letter) => letter.toUpperCase())}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="maintenance-issue">{request.issue}</p>
                <p className="product-city">
                  Related rental: {request.rental?._id || "Rental record"}
                </p>
              </article>
            ))
          )}
        </div>
      )}

      {!loading && activeTab === "analytics" && overview && (
        <div className="analytics-dashboard">
          <h3>Business overview</h3>
          <p className="analytics-note">
            Monthly rent is an estimate from active rentals; payments are not connected yet.
          </p>

          <div className="analytics-grid">
            <article className="analytics-card">
              <span>Total rental requests</span>
              <strong>{overview.rentals.total}</strong>
              <small>{overview.rentals.pending} pending · {overview.rentals.active} active</small>
            </article>
            <article className="analytics-card">
              <span>Active monthly rent estimate</span>
              <strong>{formatRupees(overview.monthlyRecurringRevenue)}</strong>
              <small>Based on active rentals</small>
            </article>
            <article className="analytics-card">
              <span>Product catalog</span>
              <strong>{overview.products.total} products</strong>
              <small>{overview.products.available} available · {overview.products.unavailable} unavailable</small>
            </article>
            <article className="analytics-card">
              <span>Maintenance requests</span>
              <strong>{overview.maintenance.total}</strong>
              <small>{overview.maintenance.open} open · {overview.maintenance.inProgress} in progress · {overview.maintenance.resolved} resolved</small>
            </article>
          </div>
        </div>
      )}

      {!loading && activeTab === "serviceAreas" && (
        <>
          <form className="admin-product-form" onSubmit={saveServiceArea}>
            <h3>{editingAreaId ? "Edit service area" : "Add a service area"}</h3>
            <div className="admin-product-fields">
              <label>
                City
                <input
                  name="city"
                  value={serviceAreaForm.city}
                  onChange={updateServiceAreaForm}
                  required
                />
              </label>
              <label>
                State
                <input
                  name="state"
                  value={serviceAreaForm.state}
                  onChange={updateServiceAreaForm}
                />
              </label>
              <label className="admin-field-wide">
                Pincodes (comma separated)
                <input
                  name="pincodes"
                  value={serviceAreaForm.pincodes}
                  onChange={updateServiceAreaForm}
                  placeholder="560001, 560002"
                />
              </label>
            </div>
            <div className="admin-form-actions">
              <button className="add-to-cart" type="submit" disabled={savingArea}>
                {savingArea ? "Saving..." : editingAreaId ? "Save changes" : "Add city"}
              </button>
              {editingAreaId && (
                <button className="cancel-button" type="button" onClick={cancelServiceAreaEdit}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          <div className="admin-product-list">
            <h3>Configured cities ({serviceAreas.length})</h3>
            {serviceAreas.length === 0 ? (
              <p className="cart-empty">No service areas added yet.</p>
            ) : (
              serviceAreas.map((area) => (
                <article className="admin-product-card" key={area._id}>
                  <div>
                    <strong>{area.city}{area.state ? `, ${area.state}` : ""}</strong>
                    <p>Pincodes: {(area.pincodes || []).join(", ") || "All pincodes"}</p>
                    <span className={area.active ? "inventory-status available" : "inventory-status unavailable"}>
                      {area.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div className="admin-product-actions">
                    <button className="cancel-button" type="button" onClick={() => editServiceArea(area)}>
                      Edit
                    </button>
                    <button
                      className="cancel-button"
                      type="button"
                      disabled={updatingId === area._id}
                      onClick={() => toggleServiceArea(area)}
                    >
                      {area.active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </>
      )}

      {!loading && activeTab === "products" && (
        <>
          <form className="admin-product-form" onSubmit={saveProduct}>
            <h3>{editingProductId ? "Edit product" : "Add a product"}</h3>
            <div className="admin-product-fields">
              <label>
                Product name
                <input name="name" value={productForm.name} onChange={updateProductForm} required />
              </label>
              <label>
                City
                <input name="city" value={productForm.city} onChange={updateProductForm} required />
              </label>
              <label>
                Category
                <select name="category" value={productForm.category} onChange={updateProductForm}>
                  <option>Furniture</option>
                  <option>Appliances</option>
                </select>
              </label>
              <label>
                Monthly rent (₹)
                <input name="monthlyRent" type="number" min="0" value={productForm.monthlyRent} onChange={updateProductForm} required />
              </label>
              <label>
                Security deposit (₹)
                <input name="securityDeposit" type="number" min="0" value={productForm.securityDeposit} onChange={updateProductForm} required />
              </label>
              <label>
                Rental durations in months
                <input name="tenureOptions" value={productForm.tenureOptions} onChange={updateProductForm} placeholder="3, 6, 12" required />
              </label>
              <label className="admin-field-wide">
                Image URL
                <input name="imageUrl" type="url" value={productForm.imageUrl} onChange={updateProductForm} required />
              </label>
              <label className="admin-field-wide">
                Description
                <textarea name="description" rows="3" value={productForm.description} onChange={updateProductForm} />
              </label>
            </div>
            <div className="admin-form-actions">
              <button className="add-to-cart" type="submit" disabled={savingProduct}>
                {savingProduct ? "Saving..." : editingProductId ? "Save changes" : "Add product"}
              </button>
              {editingProductId && (
                <button className="cancel-button" type="button" onClick={cancelProductEdit}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          <div className="admin-product-list">
            <h3>Current inventory ({products.length})</h3>
            {products.map((product) => (
              <article className="admin-product-card" key={product._id}>
                <div>
                  <strong>{product.name}</strong>
                  <p>{product.category} · {product.city} · {formatRupees(product.monthlyRent)} / month</p>
                  <span className={product.available ? "inventory-status available" : "inventory-status unavailable"}>
                    {product.available ? "Available" : "Unavailable"}
                  </span>
                </div>
                <div className="admin-product-actions">
                  <button className="cancel-button" type="button" onClick={() => startEditingProduct(product)}>
                    Edit
                  </button>
                  <button
                    className="cancel-button"
                    type="button"
                    disabled={updatingId === product._id}
                    onClick={() => toggleAvailability(product)}
                  >
                    {product.available ? "Mark unavailable" : "Mark available"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
