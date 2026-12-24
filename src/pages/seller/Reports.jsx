import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../api/api";

// =========================================================
// REUSABLE REPORT COMPONENTS
// =========================================================

const StatCard = ({
  title,
  value,
  icon,
  color = "success",
  subtitle,
}) => (
  <div className="col-12 col-sm-6 col-xl-3">
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body p-4">
        <div className="d-flex justify-content-between align-items-start gap-3">
          <div className="min-w-0">
            <p className="text-muted small mb-2">{title}</p>
            <h3 className="fw-bold mb-2 text-break">{value}</h3>
            {subtitle && (
              <small className="text-muted">{subtitle}</small>
            )}
          </div>
          <div className={`rounded-3 bg-${color}-subtle text-${color} p-3`}>
            <i className={`bi ${icon} fs-4`}></i>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const EmptyState = ({ icon, message }) => (
  <div className="text-center text-muted py-5">
    <i className={`bi ${icon} fs-1 d-block mb-3`}></i>
    {message}
  </div>
);

function Reports() {
const [overview, setOverview] = useState(null);
const [sales, setSales] = useState(null);
const [products, setProducts] = useState(null);
const [deliveries, setDeliveries] = useState(null);
const [profit, setProfit] = useState(null);

const [posOverview, setPosOverview] = useState(null);
const [posSales, setPosSales] = useState(null);
const [posProducts, setPosProducts] = useState(null);
const [branchReports, setBranchReports] = useState([]);
const [availableBranches, setAvailableBranches] = useState([]);
const [stockTransfers, setStockTransfers] = useState([]);
const [branchId, setBranchId] = useState("");

const [startDate, setStartDate] = useState("");
const [endDate, setEndDate] = useState("");

const [loading, setLoading] = useState(true);
const [error, setError] = useState("");
const [posError, setPosError] = useState("");
const [exportingExcel, setExportingExcel] = useState(false);

const [activeReport, setActiveReport] = useState("overview");
const activeReportRequestRef = useRef(null);
const [branchLoadError, setBranchLoadError] = useState("");

// =========================================================
// HELPERS
// =========================================================

const formatMoney = (amount) =>
new Intl.NumberFormat("en-KE", {
style: "currency",
currency: "KES",
minimumFractionDigits: 2,
maximumFractionDigits: 2,
}).format(Number(amount) || 0);

const formatNumber = (number) =>
new Intl.NumberFormat("en-KE").format(Number(number) || 0);

const formatPercent = (number) =>
`${formatNumber(Number(number) || 0)}%`;

const formatDate = (date) => {
if (!date) return "—";


const parsedDate = new Date(date);

if (Number.isNaN(parsedDate.getTime())) return String(date);

return parsedDate.toLocaleDateString("en-KE", {
  year: "numeric",
  month: "short",
  day: "numeric",
});


};

const formatDateTime = (date) => {
if (!date) return "—";


const parsedDate = new Date(date);

if (Number.isNaN(parsedDate.getTime())) return String(date);

return parsedDate.toLocaleString("en-KE", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});


};

const extractData = (response) => {
const data = response?.data;


if (data?.status === "error") {
  throw new Error(data.message || "Could not load report.");
}

return data;


};

const getValue = (object, ...keys) => {
for (const key of keys) {
if (
object?.[key] !== undefined &&
object?.[key] !== null
) {
return object[key];
}
}


return 0;


};

const getOptionalValue = (object, ...keys) => {
for (const key of keys) {
if (
object?.[key] !== undefined &&
object?.[key] !== null
) {
return object[key];
}
}


return null;


};

const getArray = (object, ...keys) => {
for (const key of keys) {
if (Array.isArray(object?.[key])) {
return object[key];
}
}


return [];


};

const unwrap = (data, ...keys) => {
for (const key of keys) {
if (
data?.[key] !== undefined &&
data?.[key] !== null
) {
return data[key];
}
}


return data || {};


};

const getProfit = (item) =>
getOptionalValue(
item,
"gross_profit",
"total_profit",
"profit"
);

const getMargin = (item) => {
const suppliedMargin = getOptionalValue(
item,
"profit_margin",
"margin_percentage",
"margin"
);


if (suppliedMargin !== null) {
  return Number(suppliedMargin) || 0;
}

const revenue = Number(
  getValue(
    item,
    "total_sales",
    "total_revenue",
    "revenue",
    "subtotal",
    "sales_total"
  )
);

const profitValue = getProfit(item);

if (revenue <= 0 || profitValue === null) return null;

return (Number(profitValue) / revenue) * 100;


};

const getTransactionReference = (item) =>
item?.sale_number ??
item?.transaction_reference ??
item?.reference ??
item?.receipt_number ??
item?.sale_id ??
item?.id ??
"—";

// =========================================================
// LOAD REPORTS
// Fetch only the data required by the currently selected report.
// This avoids making every reporting endpoint compete for the same
// Render worker and database connection pool on every page visit.
// =========================================================

const loadReports = useCallback(async () => {
  if (activeReportRequestRef.current) {
    activeReportRequestRef.current.abort();
  }

  const controller = new AbortController();
  activeReportRequestRef.current = controller;

  setLoading(true);
  setError("");
  setPosError("");

  const params = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;

  const posParams = {
    ...params,
    ...(branchId ? { branch_id: branchId } : {}),
  };

  const requestPlans = {
    overview: [
      {
        label: "Website overview",
        url: "/admin/reports/overview",
        params,
        apply: setOverview,
      },
      {
        label: "Website sales summary",
        url: "/admin/reports/sales",
        params,
        apply: setSales,
      },
      {
        label: "Website delivery summary",
        url: "/admin/reports/deliveries",
        params,
        apply: setDeliveries,
      },
    ],
    sales: [
      {
        label: "Website sales report",
        url: "/admin/reports/sales",
        params,
        apply: setSales,
      },
    ],
    products: [
      {
        label: "Website products report",
        url: "/admin/reports/products",
        params,
        apply: setProducts,
      },
    ],
    deliveries: [
      {
        label: "Website deliveries report",
        url: "/admin/reports/deliveries",
        params,
        apply: setDeliveries,
      },
    ],
    profit: [
      {
        label: "Website profit report",
        url: "/admin/reports/profit",
        params,
        apply: setProfit,
      },
    ],
    pos: [
      {
        label: "POS overview",
        url: "/admin/reports/pos/overview",
        params: posParams,
        apply: setPosOverview,
      },
      {
        label: "POS sales report",
        url: "/admin/reports/pos/sales",
        params: posParams,
        apply: setPosSales,
      },
      {
        label: "POS products report",
        url: "/admin/reports/pos/products",
        params: posParams,
        apply: setPosProducts,
      },
    ],
    branches: [
      {
        label: "POS branch report",
        url: "/admin/reports/pos/branches",
        params: posParams,
        apply: (data) => {
          setBranchReports(
            Array.isArray(data)
              ? data
              : getArray(data, "branches", "reports", "items")
          );
        },
        onError: () => setBranchReports([]),
      },
    ],
    transfers: [
      {
        label: "Stock transfer history",
        url: "/admin/stock-transfers",
        params: { ...posParams, limit: 100 },
        apply: (data) => setStockTransfers(getArray(data, "transfers", "items")),
        onError: () => setStockTransfers([]),
      },
    ],
  };

  const requests = requestPlans[activeReport] || [];
  const isPosReport = ["pos", "branches", "transfers"].includes(activeReport);
  const errors = [];

  try {
    const results = await Promise.allSettled(
      requests.map((request) =>
        api.get(request.url, {
          params: request.params,
          signal: controller.signal,
        })
      )
    );

    if (controller.signal.aborted) return;

    results.forEach((result, index) => {
      const request = requests[index];

      if (result.status === "fulfilled") {
        try {
          request.apply(extractData(result.value));
        } catch (error) {
          const detail = error?.message || "The response could not be processed.";
          errors.push(`${request.label} (${request.url}): ${detail}`);
          request.onError?.();
        }
        return;
      }

      const reason = result.reason;
      if (
        reason?.code === "ERR_CANCELED" ||
        reason?.name === "CanceledError"
      ) {
        return;
      }

      const status = reason?.response?.status;
      const code = reason?.code;
      const detail =
        reason?.response?.data?.message ||
        reason?.message ||
        "The request failed.";

      const requestIdentity = [
        request.label,
        request.url,
        status ? `HTTP ${status}` : code,
      ].filter(Boolean).join(" | ");

      errors.push(`${requestIdentity}: ${detail}`);
      request.onError?.();
      if (!request.onError) request.apply(null);
    });

    if (errors.length) {
      console.error(
        `Report requests failed for "${activeReport}":`,
        errors
      );
      if (isPosReport) {
        setPosError(errors.join(" "));
      } else {
        setError(errors.join(" "));
      }
    }
  } catch (error) {
    if (
      !controller.signal.aborted &&
      error?.code !== "ERR_CANCELED" &&
      error?.name !== "CanceledError"
    ) {
      const message = error?.message || "Could not load the selected report.";
      if (isPosReport) setPosError(message);
      else setError(message);
    }
  } finally {
    if (activeReportRequestRef.current === controller) {
      activeReportRequestRef.current = null;
      setLoading(false);
    }
  }
}, [activeReport, startDate, endDate, branchId]);

// Branch choices are small reference data. Fetch them once rather than
// repeating the same request whenever a report or date filter changes.
useEffect(() => {
  const controller = new AbortController();

  api.get("/admin/branches", { signal: controller.signal })
    .then((response) => {
      const data = response?.data;
      if (data?.status === "error") {
        throw new Error(data.message || "Could not load branches.");
      }
      const branches = data?.branches;
      setAvailableBranches(Array.isArray(branches) ? branches : []);
    })
    .catch((error) => {
      if (
        error?.code !== "ERR_CANCELED" &&
        error?.name !== "CanceledError"
      ) {
        setBranchLoadError(
          error?.response?.data?.message ||
          error?.message ||
          "Could not load the branch list."
        );
      }
    });

  return () => controller.abort();
}, []);

useEffect(() => {
  let cancelled = false;

  Promise.resolve().then(() => {
    if (!cancelled) loadReports();
  });

  return () => {
    cancelled = true;
    activeReportRequestRef.current?.abort();
  };
}, [loadReports]);

// EXPORT POS REPORTS TO EXCEL
// Uses the selected date filters and exports cashier POS data only.
// =========================================================

const exportPosReportsToExcel = async () => {
  setExportingExcel(true);
  setPosError("");

  try {
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (branchId) params.branch_id = branchId;

    const response = await api.get("/admin/reports/pos/export.xlsx", {
      params,
      responseType: "blob",
      timeout: 120000,
    });

    const blob = new Blob([response.data], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    const datePart = new Date().toISOString().slice(0, 10);

    link.href = downloadUrl;
    link.download = `Headmaster_Liquors_POS_Reports_${datePart}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  } catch (err) {
    let message =
      err?.response?.data?.message ||
      err?.message ||
      "Could not export the POS reports to Excel.";

    // JSON error responses can arrive as a Blob when responseType is "blob".
    if (err?.response?.data instanceof Blob) {
      try {
        const errorText = await err.response.data.text();
        const errorData = JSON.parse(errorText);
        message = errorData?.message || message;
      } catch {
        // Keep the fallback message if the response is not JSON.
      }
    }

    setPosError(message);
  } finally {
    setExportingExcel(false);
  }
};

// =========================================================
// NORMALIZE RESPONSE DATA
// =========================================================

const overviewData = unwrap(overview, "overview", "data");
const salesData = unwrap(sales, "sales", "data");
const productsData = unwrap(products, "products", "data");
const deliveriesData = unwrap(
deliveries,
"deliveries",
"data"
);
const profitData = unwrap(profit, "profit", "data");

const posOverviewData = unwrap(
posOverview,
"overview",
"data"
);
const posSalesData = unwrap(posSales, "sales", "data");
const posProductsData = unwrap(
posProducts,
"products",
"data"
);

const productList = Array.isArray(productsData)
? productsData
: getArray(
productsData,
"top_products",
"best_selling_products",
"products",
"items"
);

const salesList = Array.isArray(salesData)
? salesData
: getArray(
salesData,
"daily_sales",
"sales_by_date",
"sales",
"items"
);

const deliveryList = Array.isArray(deliveriesData)
? deliveriesData
: getArray(
deliveriesData,
"delivery_statuses",
"status_breakdown",
"deliveries",
"items"
);

const posSalesList = Array.isArray(posSalesData)
? posSalesData
: getArray(
posSalesData,
"daily_sales",
"sales_by_date",
"sales",
"transactions",
"items"
);

const posProductList = Array.isArray(posProductsData)
? posProductsData
: getArray(
posProductsData,
"top_products",
"best_selling_products",
"products",
"items"
);

const posTransactionList = getArray(
posSales,
"transactions",
"sales_records",
"sale_records"
);

const posRevenue = Number(
  getValue(
    posOverviewData,
    "sales_revenue",
    "total_revenue",
    "total_sales_revenue",
    "sales_total",
    "total_sales"
  )
);

const posCost = getOptionalValue(
  posOverviewData,
  "total_cost",
  "total_buying_cost",
  "cost_of_goods",
  "cost_of_goods_sold",
  "total_cost_of_goods"
);

const posGrossProfit = getOptionalValue(
posOverviewData,
"gross_profit",
"total_profit",
"profit"
);

const posMargin = getOptionalValue(
posOverviewData,
"profit_margin",
"margin_percentage"
);

const posUnknownCostSales = getValue(
  posOverviewData,
  "unknown_cost_sales_value",
  "unknown_cost_sales",
  "sales_with_unknown_cost",
  "unaccounted_cost_sales"
);
const posProfitComplete = posOverviewData?.profit_is_complete !== false;

// =========================================================
// REUSABLE REPORT DATA
// =========================================================

const ReportTabs = [
{
id: "overview",
label: "Website Overview",
icon: "bi-speedometer2",
},
{
id: "sales",
label: "Website Sales",
icon: "bi-currency-exchange",
},
{
id: "products",
label: "Website Products",
icon: "bi-box-seam",
},
{
id: "deliveries",
label: "Deliveries",
icon: "bi-truck",
},
{
id: "profit",
label: "Website Profit",
icon: "bi-graph-up-arrow",
},
{
id: "pos",
label: "POS Reports",
icon: "bi-shop",
},
{
id: "branches",
label: "Branch Reports",
icon: "bi-diagram-3",
},
{
id: "transfers",
label: "Stock Transfers",
icon: "bi-arrow-left-right",
},
];

// =========================================================
// LOADING STATE
// =========================================================

if (
loading &&
!overview &&
!sales &&
!products &&
!deliveries &&
!profit
) {
return ( <div className="container-fluid p-4"> <div className="d-flex flex-column align-items-center justify-content-center py-5"> <div
         className="spinner-border text-success mb-3"
         role="status"
       > <span className="visually-hidden">Loading...</span> </div>


      <h5>Loading Reports &amp; Analytics...</h5>
      <p className="text-muted">
        Please wait while we prepare your reports.
      </p>
    </div>
  </div>
);


}

// =========================================================
// MAIN DASHBOARD
// =========================================================

return ( <div className="container-fluid p-3 p-md-4 bg-light min-vh-100"> <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4"> <div> <h2 className="fw-bold mb-1"> <i className="bi bi-graph-up-arrow text-success me-2"></i>
Reports & Analytics </h2>


      <p className="text-muted mb-0">
        Review website performance, POS transactions, profitability,
        and branch performance separately.
      </p>
    </div>

    <div className="d-flex flex-wrap gap-2">
      <button
        type="button"
        className="btn btn-outline-success"
        onClick={exportPosReportsToExcel}
        disabled={exportingExcel}
        title="Export POS sales, items, payments, branch performance, and product performance to Excel"
      >
        <i
          className={`bi ${
            exportingExcel ? "bi-arrow-repeat" : "bi-file-earmark-excel"
          } me-2`}
        ></i>
        {exportingExcel ? "Preparing Excel..." : "Export POS Reports to Excel"}
      </button>

      <button
        type="button"
        className="btn btn-success"
        onClick={loadReports}
        disabled={loading}
      >
        <i
          className={`bi ${
            loading ? "bi-arrow-repeat" : "bi-arrow-clockwise"
          } me-2`}
        ></i>
        {loading ? "Refreshing..." : "Refresh Reports"}
      </button>
    </div>
  </div>

  {/* DATE FILTERS */}

  <div className="card border-0 shadow-sm mb-4">
    <div className="card-body">
      <div className="row g-3 align-items-end">
        <div className="col-12 col-md-4">
          <label
            htmlFor="startDate"
            className="form-label fw-semibold"
          >
            Start date
          </label>

          <input
            id="startDate"
            type="date"
            className="form-control"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) =>
              setStartDate(event.target.value)
            }
          />
        </div>

        <div className="col-12 col-md-4">
          <label
            htmlFor="endDate"
            className="form-label fw-semibold"
          >
            End date
          </label>

          <input
            id="endDate"
            type="date"
            className="form-control"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) =>
              setEndDate(event.target.value)
            }
          />
        </div>

        <div className="col-12 col-md-4 d-flex gap-2">
          <button
            type="button"
            className="btn btn-success flex-grow-1"
            onClick={loadReports}
            disabled={loading}
          >
            <i className="bi bi-funnel me-1"></i>
            Apply Filters
          </button>

          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => {
              setStartDate("");
              setEndDate("");
            }}
            title="Clear date filters"
            aria-label="Clear date filters"
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      </div>
      <div className="row mt-3">
        <div className="col-12 col-md-6 col-lg-4">
          <label htmlFor="posBranchFilter" className="form-label fw-semibold">POS branch filter</label>
          <select
            id="posBranchFilter"
            className="form-select"
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
          >
            <option value="">All branches</option>
            {availableBranches
              .filter((branch) => branch.is_active !== false)
              .map((branch, index) => (
                <option key={branch.id ?? index} value={branch.id}>
                  {branch.name ?? `Branch ${index + 1}`}
                </option>
              ))}
          </select>
          <small className="text-muted">Applies to POS totals, products, transactions and Excel export. Website reports remain separate.</small>
          {branchLoadError && <small className="text-danger d-block">{branchLoadError}</small>}
        </div>
      </div>
    </div>
  </div>

  {error && (
    <div className="alert alert-danger" role="alert">
      <strong>Website reports:</strong> {error}

      <button
        type="button"
        className="btn btn-sm btn-outline-danger ms-3"
        onClick={loadReports}
      >
        Retry
      </button>
    </div>
  )}

  {/* NAVIGATION */}

  <div className="d-flex gap-2 flex-wrap mb-4">
    {ReportTabs.map((tab) => (
      <button
        key={tab.id}
        type="button"
        className={`btn ${
          activeReport === tab.id
            ? "btn-success"
            : "btn-outline-success"
        }`}
        onClick={() => setActiveReport(tab.id)}
      >
        <i className={`bi ${tab.icon} me-2`}></i>
        {tab.label}
      </button>
    ))}
  </div>

  {loading && (
    <div className="alert alert-info py-2">
      <span
        className="spinner-border spinner-border-sm me-2"
        role="status"
      ></span>
      Updating report data...
    </div>
  )}

  {/* WEBSITE OVERVIEW */}

  {activeReport === "overview" && (
    <>
      <div className="row g-3 mb-4">
        <StatCard
          title="Website Orders"
          value={formatNumber(
            getValue(
              overviewData,
              "total_orders",
              "orders_count"
            )
          )}
          icon="bi-receipt"
          color="primary"
          subtitle="Website orders only"
        />

        <StatCard
          title="Website Sales"
          value={formatMoney(
            getValue(
              overviewData,
              "total_sales",
              "total_revenue",
              "sales_total"
            )
          )}
          icon="bi-currency-exchange"
          color="success"
          subtitle="Website order value"
        />

        <StatCard
          title="Customers"
          value={formatNumber(
            getValue(
              overviewData,
              "total_customers",
              "customers_count"
            )
          )}
          icon="bi-people"
          color="info"
          subtitle="Registered customers"
        />

        <StatCard
          title="Products"
          value={formatNumber(
            getValue(
              overviewData,
              "total_products",
              "products_count"
            )
          )}
          icon="bi-box-seam"
          color="warning"
          subtitle="Product catalogue"
        />
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white py-3">
              <h5 className="fw-bold mb-0">
                Website Sales Summary
              </h5>
            </div>

            <div className="card-body">
              <div className="d-flex justify-content-between border-bottom py-3 gap-3">
                <span className="text-muted">Total sales</span>
                <strong>
                  {formatMoney(
                    getValue(
                      salesData,
                      "total_sales",
                      "total_revenue",
                      "sales_total"
                    )
                  )}
                </strong>
              </div>

              <div className="d-flex justify-content-between border-bottom py-3 gap-3">
                <span className="text-muted">
                  Completed order value
                </span>
                <strong>
                  {formatMoney(
                    getValue(
                      overviewData,
                      "completed_sales",
                      "completed_order_value",
                      "completed_revenue"
                    )
                  )}
                </strong>
              </div>

              <div className="d-flex justify-content-between py-3 gap-3">
                <span className="text-muted">
                  Average order value
                </span>
                <strong>
                  {formatMoney(
                    getValue(
                      overviewData,
                      "average_order_value",
                      "average_order"
                    )
                  )}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white py-3">
              <h5 className="fw-bold mb-0">
                Delivery Summary
              </h5>
            </div>

            <div className="card-body">
              <div className="d-flex justify-content-between border-bottom py-3 gap-3">
                <span className="text-muted">
                  Total deliveries
                </span>
                <strong>
                  {formatNumber(
                    getValue(
                      deliveriesData,
                      "total_deliveries",
                      "total",
                      "count"
                    )
                  )}
                </strong>
              </div>

              <div className="d-flex justify-content-between border-bottom py-3 gap-3">
                <span className="text-muted">
                  Completed deliveries
                </span>
                <strong className="text-success">
                  {formatNumber(
                    getValue(
                      deliveriesData,
                      "completed_deliveries",
                      "completed"
                    )
                  )}
                </strong>
              </div>

              <div className="d-flex justify-content-between py-3 gap-3">
                <span className="text-muted">
                  Pending deliveries
                </span>
                <strong className="text-warning">
                  {formatNumber(
                    getValue(
                      deliveriesData,
                      "pending_deliveries",
                      "pending"
                    )
                  )}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )}

  {/* WEBSITE SALES */}

  {activeReport === "sales" && (
    <div className="card border-0 shadow-sm mb-4">
      <div className="card-header bg-white py-3">
        <h5 className="fw-bold mb-1">
          Website Sales Report
        </h5>
        <small className="text-muted">
          POS transactions are excluded from these figures.
        </small>
      </div>

      <div className="card-body">
        <div className="row g-3 mb-4">
          <StatCard
            title="Total Website Sales"
            value={formatMoney(
              getValue(
                salesData,
                "total_sales",
                "total_revenue",
                "sales_total"
              )
            )}
            icon="bi-currency-exchange"
            color="success"
          />

          <StatCard
            title="Website Orders"
            value={formatNumber(
              getValue(
                salesData,
                "total_orders",
                "orders_count"
              )
            )}
            icon="bi-receipt"
            color="primary"
          />
        </div>

        <h6 className="fw-bold mb-3">Sales Breakdown</h6>

        {salesList.length ? (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Date</th>
                  <th>Orders</th>
                  <th className="text-end">Sales (KES)</th>
                </tr>
              </thead>

              <tbody>
                {salesList.map((item, index) => (
                  <tr key={item.id ?? item.date ?? index}>
                    <td>
                      {formatDate(
                        item.date ??
                          item.day ??
                          item.created_at
                      )}
                    </td>

                    <td>
                      {formatNumber(
                        getValue(
                          item,
                          "total_orders",
                          "orders_count",
                          "orders",
                          "count"
                        )
                      )}
                    </td>

                    <td className="text-end fw-semibold">
                      {formatMoney(
                        getValue(
                          item,
                          "total_sales",
                          "total_revenue",
                          "sales",
                          "revenue",
                          "total"
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="bi-bar-chart"
            message="No website sales breakdown is available for this period."
          />
        )}
      </div>
    </div>
  )}

  {/* WEBSITE PRODUCTS */}

  {activeReport === "products" && (
    <>
      <div className="row g-3 mb-4">
        <StatCard
          title="Products Listed"
          value={formatNumber(
            getValue(
              productsData,
              "total_products",
              "products_count"
            )
          )}
          icon="bi-box-seam"
          color="primary"
        />

        <StatCard
          title="Units Sold"
          value={formatNumber(
            getValue(
              productsData,
              "total_quantity_sold",
              "units_sold",
              "total_units"
            )
          )}
          icon="bi-cart-check"
          color="success"
        />

        <StatCard
          title="Stock Remaining"
          value={formatNumber(
            getValue(
              productsData,
              "total_stock",
              "stock_remaining"
            )
          )}
          icon="bi-boxes"
          color="info"
        />

        <StatCard
          title="Product Value Sold"
          value={formatMoney(
            getValue(
              productsData,
              "total_sales",
              "total_value",
              "total_revenue"
            )
          )}
          icon="bi-cash-stack"
          color="warning"
        />
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">
            Website Best-Selling Products
          </h5>
        </div>

        <div className="card-body">
          {productList.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Product</th>
                    <th>Units Sold</th>
                    <th className="text-end">Sales Value</th>
                  </tr>
                </thead>

                <tbody>
                  {productList.map((product, index) => (
                    <tr
                      key={
                        product.product_id ??
                        product.id ??
                        index
                      }
                    >
                      <td>{index + 1}</td>

                      <td className="fw-semibold">
                        {product.product_name ??
                          product.name ??
                          "Unknown product"}
                      </td>

                      <td>
                        {formatNumber(
                          getValue(
                            product,
                            "quantity_sold",
                            "total_quantity",
                            "units_sold",
                            "quantity"
                          )
                        )}
                      </td>

                      <td className="text-end">
                        {formatMoney(
                          getValue(
                            product,
                            "total_sales",
                            "total_value",
                            "revenue",
                            "subtotal"
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="bi-box"
              message="No website product sales are available for this period."
            />
          )}
        </div>
      </div>
    </>
  )}

  {/* DELIVERIES */}

  {activeReport === "deliveries" && (
    <>
      <div className="row g-3 mb-4">
        <StatCard
          title="Total Deliveries"
          value={formatNumber(
            getValue(
              deliveriesData,
              "total_deliveries",
              "total",
              "count"
            )
          )}
          icon="bi-truck"
          color="primary"
        />

        <StatCard
          title="Completed"
          value={formatNumber(
            getValue(
              deliveriesData,
              "completed_deliveries",
              "completed"
            )
          )}
          icon="bi-check-circle"
          color="success"
        />

        <StatCard
          title="Pending"
          value={formatNumber(
            getValue(
              deliveriesData,
              "pending_deliveries",
              "pending"
            )
          )}
          icon="bi-clock-history"
          color="warning"
        />

        <StatCard
          title="Cancelled"
          value={formatNumber(
            getValue(
              deliveriesData,
              "cancelled_deliveries",
              "cancelled"
            )
          )}
          icon="bi-x-circle"
          color="danger"
        />
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">
            Delivery Status Breakdown
          </h5>
        </div>

        <div className="card-body">
          {deliveryList.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Delivery Status</th>
                    <th className="text-end">
                      Number of Deliveries
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {deliveryList.map((delivery, index) => (
                    <tr
                      key={
                        delivery.status ??
                        delivery.delivery_status ??
                        index
                      }
                    >
                      <td className="text-capitalize">
                        {String(
                          delivery.status ??
                            delivery.delivery_status ??
                            "Unknown"
                        ).replaceAll("_", " ")}
                      </td>

                      <td className="text-end fw-semibold">
                        {formatNumber(
                          getValue(
                            delivery,
                            "count",
                            "total",
                            "total_deliveries",
                            "quantity"
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="bi-truck"
              message="No delivery breakdown is available for this period."
            />
          )}
        </div>
      </div>
    </>
  )}

  {/* WEBSITE PROFIT */}

  {activeReport === "profit" && (
    <>
      <div className="row g-3 mb-4">
        <StatCard
          title="Website Revenue"
          value={formatMoney(
            getValue(
              profitData,
              "total_revenue",
              "total_sales",
              "revenue"
            )
          )}
          icon="bi-cash-stack"
          color="success"
          subtitle="Website orders only"
        />

        <StatCard
          title="Cost of Goods"
          value={formatMoney(
            getValue(
              profitData,
              "total_cost",
              "total_buying_cost",
              "cost_of_goods",
              "cost_of_goods_sold"
            )
          )}
          icon="bi-box-seam"
          color="primary"
        />

        <StatCard
          title="Gross Profit"
          value={formatMoney(
            getValue(
              profitData,
              "gross_profit",
              "total_profit",
              "profit"
            )
          )}
          icon="bi-graph-up-arrow"
          color="info"
        />

        <StatCard
          title="Profit Margin"
          value={formatPercent(
            getValue(
              profitData,
              "profit_margin",
              "margin_percentage"
            )
          )}
          icon="bi-percent"
          color="warning"
        />
      </div>

      <div className="alert alert-light border">
        <i className="bi bi-info-circle text-success me-2"></i>
        Website profit uses website order items and their recorded
        buying prices. Historical items without a buying price
        cannot have an exact gross profit calculated.
      </div>
    </>
  )}

  {/* POS REPORTS */}

  {activeReport === "pos" && (
    <>
      {posError && (
        <div className="alert alert-warning" role="alert">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {posError}
        </div>
      )}

      <div className="alert alert-info">
        <i className="bi bi-shop me-2"></i>
        POS reports use cashier sales records. They do not use
        website orders or website order items.
      </div>

      <div className="row g-3 mb-4">
        <StatCard
          title="POS Sales"
          value={formatMoney(posRevenue)}
          icon="bi-currency-exchange"
          color="success"
          subtitle="Recorded POS sales"
        />

        <StatCard
          title="POS Transactions"
          value={formatNumber(
            getValue(
              posOverviewData,
              "total_sales_count",
              "total_transactions",
              "total_sales",
              "total_orders",
              "sales_count"
            )
          )}
          icon="bi-receipt"
          color="primary"
        />

        <StatCard
          title="Paid POS Transactions"
          value={formatNumber(
            getValue(
              posOverviewData,
              "paid_sales",
              "total_paid_transactions"
            )
          )}
          icon="bi-check-circle"
          color="info"
          subtitle="Confirmed payments"
        />

        <StatCard
          title="Pending POS Transactions"
          value={formatNumber(
            getValue(
              posOverviewData,
              "pending_payment_count",
              "pending_transactions",
              "unpaid_sales_count"
            )
          )}
          icon="bi-clock-history"
          color="warning"
        />
      </div>

      <div className="row g-3 mb-4">
        <StatCard
          title="Cost of POS Goods"
          value={
            posCost === null
              ? "Unavailable"
              : formatMoney(posCost)
          }
          icon="bi-box-seam"
          color="primary"
          subtitle={
            posProfitComplete
              ? "Historical item buying prices"
              : "Known historical costs only"
          }
        />

        <StatCard
          title={
            posProfitComplete
              ? "POS Gross Profit"
              : "POS Gross Profit (Partial)"
          }
          value={
            posGrossProfit === null
              ? "Unavailable"
              : formatMoney(posGrossProfit)
          }
          icon="bi-graph-up-arrow"
          color="success"
          subtitle={
            posProfitComplete
              ? "Historical batch and legacy costs"
              : "Excludes items with unknown or invalid costs"
          }
        />

        <StatCard
          title="POS Profit Margin"
          value={
            posMargin === null
              ? "Unavailable"
              : formatPercent(posMargin)
          }
          icon="bi-percent"
          color="info"
          subtitle={
            posProfitComplete
              ? "Based on known-cost items"
              : "Based on known-cost items only"
          }
        />

        <StatCard
          title="Sales With Unknown Cost"
          value={formatMoney(posUnknownCostSales)}
          icon="bi-exclamation-circle"
          color="warning"
          subtitle="Sales needing cost records"
        />
      </div>

      {posCost === null ||
      posGrossProfit === null ||
      posMargin === null ||
      !posProfitComplete ? (
        <div className="alert alert-warning">
          <i className="bi bi-info-circle me-2"></i>
          {!posProfitComplete
            ? "POS gross profit and margin are partial: they include only items with verified historical buying costs. Items with unknown or invalid cost records are excluded from those calculations. Sales revenue remains the full confirmed paid sale total."
            : "Some profitability figures were not returned by the backend. The frontend does not guess missing costs or profits."}
        </div>
      ) : null}

      {/* POS SALES BREAKDOWN */}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">
            POS Sales Breakdown
          </h5>
          <small className="text-muted">
            Daily summaries or transaction records returned by
            the backend.
          </small>
        </div>

        <div className="card-body">
          {posTransactionList.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Reference</th>
                    <th>Date</th>
                    <th>Branch</th>
                    <th>Payment Method</th>
                    <th>Payment Status</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {posTransactionList.map((item, index) => (
                    <tr
                      key={
                        item.id ??
                        item.sale_number ??
                        index
                      }
                    >
                      <td className="fw-semibold">
                        {getTransactionReference(item)}
                      </td>

                      <td>
                        {formatDateTime(
                          item.created_at ??
                            item.date ??
                            item.sale_date
                        )}
                      </td>

                      <td>
                        {item.branch_name ??
                          item.branch?.name ??
                          item.branch ??
                          "—"}
                      </td>

                      <td className="text-capitalize">
                        {String(
                          item.payment_method ?? "—"
                        ).replaceAll("_", " ")}
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            ["paid", "success", "successful", "completed"].includes(
                              String(
                                item.payment_status ??
                                  item.status ??
                                  ""
                              ).toLowerCase()
                            )
                              ? "text-bg-success"
                              : "text-bg-warning"
                          }`}
                        >
                          {item.payment_status ??
                            item.status ??
                            "Unknown"}
                        </span>
                      </td>

                      <td className="text-end fw-semibold">
                        {formatMoney(
                          getValue(
                            item,
                            "total",
                            "amount",
                            "total_amount",
                            "sale_total"
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : posSalesList.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Transactions</th>
                    <th className="text-end">Sales (KES)</th>
                    <th className="text-end">Gross Profit (known costs)</th>
                    <th className="text-end">Margin (known costs)</th>
                  </tr>
                </thead>

                <tbody>
                  {posSalesList.map((item, index) => {
                    const itemProfit = getProfit(item);
                    const itemMargin = getMargin(item);
                    const itemProfitComplete =
                      item.profit_is_complete !== false &&
                      item.cost_known !== false;

                    return (
                      <tr
                        key={
                          item.id ??
                          item.date ??
                          item.day ??
                          index
                        }
                      >
                        <td>
                          {formatDate(
                            item.date ??
                              item.day ??
                              item.created_at
                          )}
                        </td>

                        <td>
                          {formatNumber(
                            getValue(
                              item,
                              "total_sales_count",
                              "total_transactions",
                              "transactions",
                              "sales_count",
                              "sales",
                              "count"
                            )
                          )}
                        </td>

                        <td className="text-end fw-semibold">
                          {formatMoney(
                            getValue(
                              item,
                              "total_sales",
                              "total_revenue",
                              "sales_revenue",
                              "sales",
                              "revenue",
                              "total"
                            )
                          )}
                        </td>

                        <td className="text-end">
                          {itemProfit === null
                            ? "Unavailable"
                            : (
                              <>
                                {itemProfitComplete ? "" : "Partial: "}
                                {formatMoney(itemProfit)}
                              </>
                            )}
                        </td>

                        <td className="text-end">
                          {itemMargin === null
                            ? "Unavailable"
                            : (
                              <>
                                {itemProfitComplete ? "" : "Partial: "}
                                {formatPercent(itemMargin)}
                              </>
                            )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="bi-receipt"
              message="No POS sales breakdown is available for this period."
            />
          )}
        </div>
      </div>

      {/* POS BEST-SELLING PRODUCTS */}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">
            Best-Selling POS Products
          </h5>
        </div>

        <div className="card-body">
          {posProductList.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Product</th>
                    <th>Units Sold</th>
                    <th className="text-end">Sales Value</th>
                    <th className="text-end">Cost</th>
                    <th className="text-end">Gross Profit (known costs)</th>
                    <th className="text-end">Margin (known costs)</th>
                  </tr>
                </thead>

                <tbody>
                  {posProductList.map((product, index) => {
                    const productCost = getOptionalValue(
                      product,
                      "total_cost",
                      "total_buying_cost",
                      "cost_of_goods",
                      "cost_of_goods_sold"
                    );

                    const productProfit = getProfit(product);
                    const productMargin = getMargin(product);
                    const productProfitComplete =
                      product.profit_is_complete !== false &&
                      product.cost_known !== false &&
                      product.unknown_cost !== true;

                    return (
                      <tr
                        key={
                          product.product_id ??
                          product.id ??
                          index
                        }
                      >
                        <td>{index + 1}</td>

                        <td className="fw-semibold">
                          {product.product_name ??
                            product.name ??
                            "Unknown product"}
                        </td>

                        <td>
                          {formatNumber(
                            getValue(
                              product,
                              "quantity_sold",
                              "total_quantity",
                              "units_sold",
                              "quantity"
                            )
                          )}
                        </td>

                        <td className="text-end">
                          {formatMoney(
                            getValue(
                              product,
                              "total_sales",
                              "total_value",
                              "sales_revenue",
                              "revenue",
                              "subtotal"
                            )
                          )}
                        </td>

                        <td className="text-end">
                          {productCost === null
                            ? "Unavailable"
                            : formatMoney(productCost)}
                        </td>

                        <td className="text-end">
                          {productProfit === null
                            ? "Unavailable"
                            : (
                              <>
                                {productProfitComplete ? "" : "Partial: "}
                                {formatMoney(productProfit)}
                              </>
                            )}
                        </td>

                        <td className="text-end">
                          {productMargin === null
                            ? "Unavailable"
                            : (
                              <>
                                {productProfitComplete ? "" : "Partial: "}
                                {formatPercent(productMargin)}
                              </>
                            )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="bi-box-seam"
              message="No POS product sales are available."
            />
          )}
        </div>
      </div>
    </>
  )}

  {/* BRANCH REPORTS */}

  {activeReport === "branches" && (
    <>
      {posError && (
        <div className="alert alert-warning" role="alert">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {posError}
        </div>
      )}

      <div className="alert alert-info">
        <i className="bi bi-diagram-3 me-2"></i>
        Each branch is reported separately using its own POS
        sales records and branch stock workflow. Website orders
        are excluded.
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">Branch Performance</h5>
        </div>

        <div className="card-body">
          {branchReports.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Branch</th>
                    <th>Transactions</th>
                    <th className="text-end">Sales (KES)</th>
                    <th className="text-end">Paid Transactions</th>
                    <th className="text-end">Cost of Goods</th>
                    <th className="text-end">Gross Profit (known costs)</th>
                    <th className="text-end">Margin (known costs)</th>
                  </tr>
                </thead>

                <tbody>
                  {branchReports.map((branch, index) => {
                    const branchCost = getOptionalValue(
                      branch,
                      "total_cost",
                      "total_buying_cost",
                      "cost_of_goods",
                      "cost_of_goods_sold"
                    );

                    const branchProfit = getProfit(branch);
                    const branchMargin = getMargin(branch);
                    const branchProfitComplete =
                      branch.profit_is_complete !== false &&
                      branch.cost_known !== false &&
                      branch.unknown_cost !== true;

                    return (
                      <tr
                        key={
                          branch.branch_id ??
                          branch.id ??
                          index
                        }
                      >
                        <td className="fw-semibold">
                          {branch.branch_name ??
                            branch.name ??
                            `Branch ${index + 1}`}
                        </td>

                        <td>
                          {formatNumber(
                            getValue(
                              branch,
                              "total_transactions",
                              "total_sales_count",
                              "sales_count",
                              "total_orders"
                            )
                          )}
                        </td>

                        <td className="text-end">
                          {formatMoney(
                            getValue(
                              branch,
                              "total_sales",
                              "total_revenue",
                              "sales_total",
                              "sales_revenue"
                            )
                          )}
                        </td>

                        <td className="text-end text-success">
                          {formatNumber(
                            getValue(
                              branch,
                              "paid_sales",
                              "paid_transactions",
                              "total_paid_transactions"
                            )
                          )}
                        </td>

                        <td className="text-end">
                          {branchCost === null
                            ? "Unavailable"
                            : formatMoney(branchCost)}
                        </td>

                        <td className="text-end">
                          {branchProfit === null
                            ? "Unavailable"
                            : (
                              <>
                                {branchProfitComplete ? "" : "Partial: "}
                                {formatMoney(branchProfit)}
                              </>
                            )}
                        </td>

                        <td className="text-end">
                          {branchMargin === null
                            ? "Unavailable"
                            : (
                              <>
                                {branchProfitComplete ? "" : "Partial: "}
                                {formatPercent(branchMargin)}
                              </>
                            )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="bi-diagram-3"
              message="No branch report data is available yet."
            />
          )}
        </div>
      </div>
    </>
  )}

  {/* STOCK TRANSFERS */}

  {activeReport === "transfers" && (
    <>
      {posError && (
        <div className="alert alert-warning" role="alert">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {posError}
        </div>
      )}
      <div className="alert alert-info">
        <i className="bi bi-info-circle me-2"></i>
        Interbranch transfers are inventory movements, not sales. They change stock quantities and branch-level stock valuation, but must not add revenue, COGS or gross profit. Batch cost and selling-price history should be preserved by the backend transfer workflow.
      </div>
      <div className="row g-3 mb-4">
        <StatCard title="Transfers listed" value={formatNumber(stockTransfers.length)} icon="bi-arrow-left-right" color="primary" subtitle="Latest 100 transfers" />
        <StatCard title="Units transferred" value={formatNumber(stockTransfers.reduce((sum, transfer) => sum + Number(transfer.total_quantity ?? transfer.quantity ?? (transfer.items || []).reduce((n, item) => n + Number(item.quantity || 0), 0)), 0))} icon="bi-box-seam" color="success" subtitle="Quantity across listed transfer records" />
      </div>
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between gap-2">
          <h5 className="fw-bold mb-0">Interbranch Transfer History</h5>
          <small className="text-muted">Filtered by selected branch when applicable</small>
        </div>
        <div className="card-body">
          {stockTransfers.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light"><tr><th>Reference</th><th>Date</th><th>From</th><th>To</th><th>Products / quantities</th><th>Initiated by</th><th>Status</th></tr></thead>
                <tbody>
                  {stockTransfers.map((transfer, index) => (
                    <tr key={transfer.id ?? transfer.reference ?? index}>
                      <td className="fw-semibold">{transfer.reference ?? transfer.transfer_number ?? `Transfer #${transfer.id ?? index + 1}`}</td>
                      <td>{formatDateTime(transfer.created_at ?? transfer.date)}</td>
                      <td>{transfer.source_branch_name ?? transfer.source_branch?.name ?? transfer.source_branch ?? "—"}</td>
                      <td>{transfer.destination_branch_name ?? transfer.destination_branch?.name ?? transfer.destination_branch ?? "—"}</td>
                      <td><div className="small">{(transfer.items || []).map((item, itemIndex) => <div key={item.id ?? itemIndex}>{item.product_name ?? item.source_product_name ?? item.product?.name ?? "Product"}: <strong>{formatNumber(item.quantity)}</strong></div>)}</div></td>
                      <td>{transfer.admin_username ?? transfer.initiated_by ?? transfer.created_by ?? "—"}</td>
                      <td><span className="badge text-bg-success">{transfer.status ?? "Completed"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon="bi-arrow-left-right" message="No interbranch transfers were returned for this selection." />
          )}
        </div>
      </div>
    </>
  )}

  {/* FOOTER */}

  <div className="alert alert-light border mt-4 mb-0">
    <i className="bi bi-info-circle text-success me-2"></i>
    <strong>Reporting note:</strong> Website reports use website
    orders. POS and branch reports use separate cashier sales
    records. Interbranch transfers affect inventory movement and stock valuation only; they are not sales. Recorded sales are not automatically treated as
    confirmed payments. Profit figures depend on historical
    buying prices recorded against the sold items.
  </div>
</div>


);
}

export default Reports;
