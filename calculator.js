/**
 * Human-I-T Tech Donation Value Calculator
 *
 * Calculates the total social impact value of donating technology equipment,
 * combining tax deduction estimates with the resale value foregone.
 *
 * Data Sources:
 * - IRS Publication 946: MACRS depreciation schedules for 5-year property
 * - 2024-2025 refurbished market data for business-grade equipment
 */

// ============================================================================
// IRS MACRS DEPRECIATION SCHEDULES
// ============================================================================

/**
 * IRS MACRS Depreciation Rates for 5-Year Property
 * Per IRS Publication 946, computers and peripheral equipment are classified
 * as 5-year property under MACRS using the half-year convention.
 *
 * Annual depreciation rates:
 * Year 1: 20.00%
 * Year 2: 32.00%
 * Year 3: 19.20%
 * Year 4: 11.52%
 * Year 5: 11.52%
 * Year 6: 5.76%
 *
 * These cumulative percentages represent total depreciation taken by end of each year.
 */
const MACRS_5_YEAR_CUMULATIVE = {
    1: 0.20,     // 20% depreciated after year 1
    2: 0.52,     // 52% depreciated after year 2 (20% + 32%)
    3: 0.712,    // 71.2% depreciated after year 3 (+ 19.2%)
    4: 0.8272,   // 82.72% depreciated after year 4 (+ 11.52%)
    5: 0.9424,   // 94.24% depreciated after year 5 (+ 11.52%)
    6: 1.00      // 100% depreciated after year 6 (+ 5.76%)
};

/**
 * Calculate the remaining book value of an asset based on IRS MACRS depreciation
 * @param {number} originalValue - Original purchase price of the asset
 * @param {number} yearsOld - Number of years since the asset was placed in service
 * @returns {number} - Remaining book value (fair market value for tax purposes)
 */
function calculateDepreciatedValue(originalValue, yearsOld) {
    if (yearsOld <= 0) {
        return originalValue;
    }

    // Cap at 6 years (fully depreciated under MACRS)
    const effectiveYears = Math.min(yearsOld, 6);
    const cumulativeDepreciation = MACRS_5_YEAR_CUMULATIVE[effectiveYears] || 1.0;
    const remainingValue = originalValue * (1 - cumulativeDepreciation);

    // Minimum salvage value is 5% of original for functional equipment
    const minSalvageValue = originalValue * 0.05;

    return Math.max(remainingValue, minSalvageValue);
}

// ============================================================================
// REFURBISHED MARKET RESALE VALUES (2024-2025 Data)
// ============================================================================

/**
 * Estimated resale values based on conservative 2024-2025 refurbished market data
 * for business-grade equipment in working condition.
 *
 * Values represent what equipment could fetch if sold to an ITAD vendor.
 * We use the midpoint of the provided ranges for calculations.
 */
const RESALE_VALUE_TIERS = {
    laptop: {
        // 1-2 years: $200-400
        tier1: { min: 200, max: 400, midpoint: 300 },
        // 3-4 years: $100-200
        tier2: { min: 100, max: 200, midpoint: 150 },
        // 5+ years: $25-75
        tier3: { min: 25, max: 75, midpoint: 50 }
    },
    desktop: {
        // 1-2 years: $150-300
        tier1: { min: 150, max: 300, midpoint: 225 },
        // 3-4 years: $75-150
        tier2: { min: 75, max: 150, midpoint: 112 },
        // 5+ years: $20-50
        tier3: { min: 20, max: 50, midpoint: 35 }
    },
    server: {
        // 1-2 years: $500-2000
        tier1: { min: 500, max: 2000, midpoint: 1250 },
        // 3-4 years: $200-500
        tier2: { min: 200, max: 500, midpoint: 350 },
        // 5+ years: $50-200
        tier3: { min: 50, max: 200, midpoint: 125 }
    },
    network: {
        // 1-2 years: $100-300
        tier1: { min: 100, max: 300, midpoint: 200 },
        // 3-4 years: $50-150
        tier2: { min: 50, max: 150, midpoint: 100 },
        // 5+ years: $15-50
        tier3: { min: 15, max: 50, midpoint: 32 }
    }
};

/**
 * Get the resale value tier based on device age
 * @param {number} yearsOld - Age of the device in years
 * @returns {string} - Tier key (tier1, tier2, or tier3)
 */
function getResaleTier(yearsOld) {
    if (yearsOld <= 2) {
        return 'tier1';
    } else if (yearsOld <= 4) {
        return 'tier2';
    } else {
        return 'tier3';
    }
}

/**
 * Get the age range description for a tier
 * @param {string} tier - Tier key
 * @returns {string} - Human-readable age range
 */
function getTierAgeRange(tier) {
    switch (tier) {
        case 'tier1': return '1-2 years old';
        case 'tier2': return '3-4 years old';
        case 'tier3': return '5+ years old';
        default: return 'unknown age';
    }
}

/**
 * Calculate estimated resale value for a device
 * @param {string} deviceType - Type of device (laptop, desktop, server, network)
 * @param {number} yearsOld - Age of the device in years
 * @returns {object} - Resale value data including min, max, and midpoint
 */
function getResaleValue(deviceType, yearsOld) {
    const tier = getResaleTier(yearsOld);
    const tierData = RESALE_VALUE_TIERS[deviceType]?.[tier];

    if (!tierData) {
        return { min: 0, max: 0, midpoint: 0, tier: tier };
    }

    return { ...tierData, tier: tier };
}

// ============================================================================
// CALCULATOR LOGIC
// ============================================================================

/**
 * Format number as currency
 * @param {number} amount - Amount to format
 * @returns {string} - Formatted currency string
 */
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

/**
 * Format number as a range of currency values
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {string} - Formatted range string
 */
function formatCurrencyRange(min, max) {
    return `${formatCurrency(min)} - ${formatCurrency(max)}`;
}

/**
 * Calculate years old from acquisition year
 * @param {number} acquisitionYear - Year of acquisition
 * @returns {number} - Number of years old
 */
function calculateYearsOld(acquisitionYear) {
    const currentYear = new Date().getFullYear();
    return currentYear - acquisitionYear;
}

/**
 * Get device type display name
 * @param {string} type - Device type key
 * @returns {string} - Display name
 */
function getDeviceDisplayName(type) {
    const names = {
        laptop: 'Laptops',
        desktop: 'Desktops',
        server: 'Servers',
        network: 'Networking Equipment'
    };
    return names[type] || type;
}

/**
 * Main calculation function
 */
function calculateDonationValue() {
    // Get input values for all device types
    const devices = {
        laptop: {
            qty: parseInt(document.getElementById('laptopQty').value) || 0,
            year: parseInt(document.getElementById('laptopYear').value) || new Date().getFullYear(),
            value: parseFloat(document.getElementById('laptopValue').value) || 0
        },
        desktop: {
            qty: parseInt(document.getElementById('desktopQty').value) || 0,
            year: parseInt(document.getElementById('desktopYear').value) || new Date().getFullYear(),
            value: parseFloat(document.getElementById('desktopValue').value) || 0
        },
        server: {
            qty: parseInt(document.getElementById('serverQty').value) || 0,
            year: parseInt(document.getElementById('serverYear').value) || new Date().getFullYear(),
            value: parseFloat(document.getElementById('serverValue').value) || 0
        },
        network: {
            qty: parseInt(document.getElementById('networkQty').value) || 0,
            year: parseInt(document.getElementById('networkYear').value) || new Date().getFullYear(),
            value: parseFloat(document.getElementById('networkValue').value) || 0
        }
    };

    // Validate - at least one device must be entered
    const totalDevices = devices.laptop.qty + devices.desktop.qty + devices.server.qty + devices.network.qty;
    if (totalDevices === 0) {
        alert('Please enter at least one device quantity.');
        return;
    }

    // Calculate values for each device type
    let totalTaxDeduction = 0;
    let totalResaleValue = 0;
    let totalDeviceCount = 0;
    const breakdown = [];

    for (const [type, data] of Object.entries(devices)) {
        if (data.qty > 0) {
            const yearsOld = calculateYearsOld(data.year);

            // Tax deduction (depreciated value)
            const depreciatedValue = calculateDepreciatedValue(data.value, yearsOld);
            const deviceTaxDeduction = data.qty * depreciatedValue;

            // Resale value foregone
            const resaleData = getResaleValue(type, yearsOld);
            const deviceResaleValue = data.qty * resaleData.midpoint;

            totalTaxDeduction += deviceTaxDeduction;
            totalResaleValue += deviceResaleValue;
            totalDeviceCount += data.qty;

            breakdown.push({
                type: type,
                displayName: getDeviceDisplayName(type),
                qty: data.qty,
                yearsOld: yearsOld,
                originalValue: data.value,
                depreciatedValue: depreciatedValue,
                taxDeduction: deviceTaxDeduction,
                resaleData: resaleData,
                resaleValue: deviceResaleValue
            });
        }
    }

    // Calculate total social impact
    const totalImpact = totalTaxDeduction + totalResaleValue;

    // Update results display
    document.getElementById('taxDeduction').textContent = formatCurrency(totalTaxDeduction);
    document.getElementById('resaleValue').textContent = formatCurrency(totalResaleValue);
    document.getElementById('totalImpact').textContent = formatCurrency(totalImpact);

    // Build impact message
    const impactMessageEl = document.getElementById('impactMessage');
    impactMessageEl.innerHTML = `
        <p>
            <strong>By donating instead of selling, you're contributing
            <span class="highlight">${formatCurrency(totalResaleValue)}</span>
            in working equipment to bridge the digital divide.</strong>
            <br><br>
            Your ${totalDeviceCount} device${totalDeviceCount !== 1 ? 's' : ''} will be refurbished and placed
            with individuals and families who need technology access — creating real opportunity.
        </p>
    `;

    // Build breakdown content
    let breakdownHTML = '';

    // Tax deduction section
    breakdownHTML += `<div class="breakdown-item" style="border-bottom: none; padding-bottom: 4px;"><span class="breakdown-label" style="font-weight: 600; color: #1e40af;">Tax Deduction Breakdown (IRS MACRS)</span><span class="breakdown-value"></span></div>`;

    for (const item of breakdown) {
        const depreciationPercent = Math.round((1 - item.depreciatedValue / item.originalValue) * 100);
        breakdownHTML += `
            <div class="breakdown-item">
                <span class="breakdown-label">${item.displayName} (${item.qty} × ${formatCurrency(item.depreciatedValue)} book value)</span>
                <span class="breakdown-value">${formatCurrency(item.taxDeduction)}</span>
            </div>
        `;
    }

    breakdownHTML += `
        <div class="breakdown-item subtotal tax-subtotal">
            <span class="breakdown-label">Tax Deduction Estimate</span>
            <span class="breakdown-value">${formatCurrency(totalTaxDeduction)}</span>
        </div>
    `;

    // Resale value section
    breakdownHTML += `<div class="breakdown-item" style="border-bottom: none; padding-bottom: 4px; padding-top: 16px;"><span class="breakdown-label" style="font-weight: 600; color: #065f46;">Equipment Value Contributed</span><span class="breakdown-value"></span></div>`;

    for (const item of breakdown) {
        breakdownHTML += `
            <div class="breakdown-item">
                <span class="breakdown-label">${item.displayName} (${item.qty} × ${formatCurrency(item.resaleData.midpoint)} est. value, ${getTierAgeRange(item.resaleData.tier)})</span>
                <span class="breakdown-value">${formatCurrency(item.resaleValue)}</span>
            </div>
        `;
    }

    breakdownHTML += `
        <div class="breakdown-item subtotal resale-subtotal">
            <span class="breakdown-label">Equipment Value Contributed</span>
            <span class="breakdown-value">${formatCurrency(totalResaleValue)}</span>
        </div>
    `;

    // Total
    breakdownHTML += `
        <div class="breakdown-item total">
            <span class="breakdown-label">Total Social Impact of Your Donation</span>
            <span class="breakdown-value">${formatCurrency(totalImpact)}</span>
        </div>
    `;

    document.getElementById('breakdownContent').innerHTML = breakdownHTML;

    // Show results section
    document.getElementById('results').classList.remove('hidden');

    // Scroll to results
    document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Populate year dropdowns with options
 */
function populateYearDropdowns() {
    const currentYear = new Date().getFullYear();
    const yearSelects = ['laptopYear', 'desktopYear', 'serverYear', 'networkYear'];

    yearSelects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (!select) return;

        // Add years from current year back to 10 years ago
        for (let year = currentYear; year >= currentYear - 10; year--) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            select.appendChild(option);
        }
    });
}

/**
 * Initialize the calculator
 */
function init() {
    populateYearDropdowns();

    // Add event listener for calculate button
    const calculateBtn = document.getElementById('calculateBtn');
    if (calculateBtn) {
        calculateBtn.addEventListener('click', calculateDonationValue);
    }

    // Add keyboard support for calculate
    document.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            calculateDonationValue();
        }
    });

    // Add input validation for number fields
    const numberInputs = document.querySelectorAll('input[type="number"]');
    numberInputs.forEach(input => {
        input.addEventListener('input', function() {
            if (this.value < 0) {
                this.value = 0;
            }
        });
    });
}

// Run initialization when DOM is ready
document.addEventListener('DOMContentLoaded', init);
