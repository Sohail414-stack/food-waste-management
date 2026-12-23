import { useCallback, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import './App.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const initialAuth = {
name: '',
email: '',
password: '',
role: 'RECEIVER',
}

const initialFood = () => ({
foodName: '',
foodType: 'Cooked',
categoryName: '',
quantity: '1',
unit: 'PLATE',
description: '',
preparationDate: new Date().toISOString().slice(0, 16),
storageTemperature: '25',
storageCondition: 'Covered',
pickupAddress: '',
latitude: '',
longitude: '',
})

function normalizeUser(data) {
const userData =
data?.user && typeof data.user === 'object' ? data.user : data

const rawRole = String(userData?.role ?? '').toUpperCase()
const id = userData?.id ?? userData?.userId

return {
...data,
...userData,
id: id == null ? id : Number(id),
role: rawRole,
}
}

async function readResponse(response) {
const text = await response.text()
if (!text) return {}

try {
return JSON.parse(text)
} catch {
return { message: text }
}
}

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
const toRadians = (degrees) => (degrees * Math.PI) / 180
const earthRadiusKm = 6371

const dLat = toRadians(Number(lat2) - Number(lat1))
const dLon = toRadians(Number(lon2) - Number(lon1))

const a =
Math.sin(dLat / 2) ** 2 +
Math.cos(toRadians(Number(lat1))) *
Math.cos(toRadians(Number(lat2))) *
Math.sin(dLon / 2) ** 2

return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function validCoordinates(latitude, longitude) {
const lat = Number(latitude)
const lon = Number(longitude)

return (
latitude !== null &&
latitude !== '' &&
longitude !== null &&
longitude !== '' &&
Number.isFinite(lat) &&
Number.isFinite(lon) &&
lat >= -90 &&
lat <= 90 &&
lon >= -180 &&
lon <= 180
)
}

const MEAL_DB_SEARCH_API = 'https://www.themealdb.com/api/json/v1/1/search.php?s=';
const FALLBACK_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1547592180-85f173990554?w=800&auto=format&fit=crop';

// Dish-specific fallback photos ensure Indian foods do not all show the same salad.
// TheMealDB is tried first; these are used when that dish is not in its catalogue.
const FOOD_FALLBACK_IMAGES = {
  biryani: 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken%20biriyani.jpg?width=900',
  khichdi: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=900&auto=format&fit=crop',
  pulao: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?w=900&auto=format&fit=crop',
  rice: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?w=900&auto=format&fit=crop',
  samosa: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=900&auto=format&fit=crop',
  paneer: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=900&auto=format&fit=crop',
  pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=900&auto=format&fit=crop',
  burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&auto=format&fit=crop',
  pasta: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=900&auto=format&fit=crop',
  noodles: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=900&auto=format&fit=crop',
  salad: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900&auto=format&fit=crop',
  cake: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=900&auto=format&fit=crop',
};

function getFoodFallbackImage(foodName = '') {
  const name = String(foodName).toLowerCase();
  const key = Object.keys(FOOD_FALLBACK_IMAGES).find((food) => name.includes(food));
  return key ? FOOD_FALLBACK_IMAGES[key] : FALLBACK_FOOD_IMAGE;
}

// Cache API results so repeated food cards do not make duplicate requests.
const foodImageCache = new Map();
const foodImageRequests = new Map();

function getFoodSearchTerms(foodName = '') {
  const name = String(foodName).trim().toLowerCase();
  const aliases = {
    khichdi: ['khichdi'],
    khichri: ['khichdi'],
    biryani: ['biryani'],
    pulao: ['pulao'],
    pulav: ['pulao'],
    dal: ['dal', 'lentil'],
    daal: ['dal', 'lentil'],
    chapati: ['chapati', 'bread'],
    roti: ['roti', 'bread'],
    naan: ['naan', 'bread'],
    paratha: ['paratha', 'bread'],
    samosa: ['samosa', 'pastry'],
    kachori: ['kachori', 'pastry'],
    chowmein: ['chow mein', 'noodles'],
    noodles: ['noodles', 'pasta'],
    paneer: ['paneer', 'curry'],
    chole: ['chole', 'chickpea'],
    rajma: ['rajma', 'kidney beans'],
    dosa: ['dosa', 'pancake'],
    idli: ['idli', 'cake'],
  };

  const matchedAlias = Object.keys(aliases).find((key) => name.includes(key));
  const terms = matchedAlias ? aliases[matchedAlias] : [name];
  return [...new Set(terms.filter(Boolean))];
}

async function fetchFoodImage(foodName, signal) {
  const normalizedFoodName = String(foodName || '').trim().toLowerCase();

  // TheMealDB does not reliably catalogue Indian biryani and can return an
  // unrelated meal. Use the dedicated biryani photo instead of a false match.
  if (normalizedFoodName.includes('biryani') || normalizedFoodName.includes('biriyani')) {
    return getFoodFallbackImage(foodName);
  }

  const searchTerms = getFoodSearchTerms(foodName);

  for (const term of searchTerms) {
    const response = await fetch(
      `${MEAL_DB_SEARCH_API}${encodeURIComponent(term)}`,
      { signal }
    );

    if (!response.ok) {
      throw new Error(`TheMealDB request failed: ${response.status}`);
    }

    const data = await response.json();
    const meals = Array.isArray(data.meals) ? data.meals : [];

    if (meals.length > 0) {
      const normalizedName = String(foodName).trim().toLowerCase();
      const exactMeal = meals.find(
        (meal) => String(meal.strMeal || '').trim().toLowerCase() === normalizedName
      );
      const selectedMeal = exactMeal || meals[0];

      if (selectedMeal?.strMealThumb) {
        return selectedMeal.strMealThumb;
      }
    }
  }

  return getFoodFallbackImage(foodName);
}

function FoodImage({ foodName }) {
  const [imageUrl, setImageUrl] = useState(() => {
    const key = String(foodName || '').trim().toLowerCase();
    return foodImageCache.get(key) || getFoodFallbackImage(foodName);
  });

  useEffect(() => {
    const key = String(foodName || '').trim().toLowerCase();
    let active = true;
    const controller = new AbortController();

    if (!key) {
      setImageUrl(getFoodFallbackImage(foodName));
      return () => controller.abort();
    }

    if (foodImageCache.has(key)) {
      setImageUrl(foodImageCache.get(key));
      return () => controller.abort();
    }

    setImageUrl(getFoodFallbackImage(foodName));

    const request = foodImageRequests.get(key) || fetchFoodImage(foodName, controller.signal);
    foodImageRequests.set(key, request);

    request
      .then((url) => {
        const finalUrl = url || getFoodFallbackImage(foodName);
        foodImageCache.set(key, finalUrl);
        if (active) setImageUrl(finalUrl);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error(`Image lookup failed for "${foodName}":`, error);
        }
        if (active) setImageUrl(getFoodFallbackImage(foodName));
      })
      .finally(() => {
        foodImageRequests.delete(key);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [foodName]);

  return (
    <img
      src={imageUrl}
      alt={foodName || 'Available food'}
      loading="lazy"
      onError={(event) => {
        // If the primary image host fails, try Wikimedia's alternate biryani photo.
        event.currentTarget.onerror = null;
        const name = String(foodName || '').toLowerCase();
        event.currentTarget.src =
          name.includes('biryani') || name.includes('biriyani')
            ? 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken-biriyani.jpg?width=900'
            : FALLBACK_FOOD_IMAGE;
      }}
    />
  );
}

function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <span className="loading-inline">
      <span className="loading-spinner" aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}

function FoodSkeleton() {
  return (
    <div className="food-grid" aria-label="Loading food items">
      {Array.from({ length: 6 }).map((_, index) => (
        <article className="food-card skeleton-card" key={index}>
          <div className="skeleton skeleton-image" />
          <div className="food-info">
            <div className="skeleton skeleton-line short" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line medium" />
            <div className="skeleton skeleton-line" />
          </div>
        </article>
      ))}
    </div>
  )
}

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <div className="page-loader-spinner" />
      <h2>Loading FoodRescue</h2>
      <p>Preparing your page...</p>
    </div>
  )
}

function App() {
const navigate = useNavigate()
const { pathname } = useLocation()
const [pageLoading, setPageLoading] = useState(false)

useEffect(() => {
  setPageLoading(true)
  window.scrollTo(0, 0)
  const timer = window.setTimeout(() => setPageLoading(false), 350)
  return () => window.clearTimeout(timer)
}, [pathname])

const [foods, setFoods] = useState([])
const [loading, setLoading] = useState(true)
const [error, setError] = useState('')

const [receiverLocation, setReceiverLocation] = useState(null)
const [locationMessage, setLocationMessage] = useState('')
const [locationLoading, setLocationLoading] = useState(false)

const [authMode, setAuthMode] = useState('')
const [currentUser, setCurrentUser] = useState(null)
const [authForm, setAuthForm] = useState(initialAuth)
const [authLoading, setAuthLoading] = useState(false)
const [message, setMessage] = useState('')
const [authError, setAuthError] = useState('')

const [showFoodForm, setShowFoodForm] = useState(false)
const [foodForm, setFoodForm] = useState(initialFood)
const [foodLoading, setFoodLoading] = useState(false)
const [foodMessage, setFoodMessage] = useState('')
const [foodError, setFoodError] = useState('')

const [requestingFoodId, setRequestingFoodId] = useState(null)

const [providerRequests, setProviderRequests] = useState([])
const [requestsLoading, setRequestsLoading] = useState(false)
const [requestActionId, setRequestActionId] = useState(null)
const [requestError, setRequestError] = useState('')
const [requestMessage, setRequestMessage] = useState('')

const [acceptedRequests, setAcceptedRequests] = useState([])
const [acceptedLoading, setAcceptedLoading] = useState(false)
const [verificationCodes, setVerificationCodes] = useState({})
const [verifyingRequestId, setVerifyingRequestId] = useState(null)
const [verificationMessage, setVerificationMessage] = useState('')
const [verificationError, setVerificationError] = useState('')

const [myRequests, setMyRequests] = useState([])
const [myRequestsLoading, setMyRequestsLoading] = useState(false)
const [myRequestsError, setMyRequestsError] = useState('')
const [myRequestsMessage, setMyRequestsMessage] = useState('')
const [requestSummary, setRequestSummary] = useState(null)
const [cancelRequestId, setCancelRequestId] = useState(null)

const loadFoods = useCallback(async () => {
setLoading(true)
setError('')


try {
  const response = await fetch(`${API}/food/available`)
  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Food API failed: ${response.status}`
    )
  }

  setFoods(Array.isArray(data) ? data : [])
} catch (err) {
  console.error('Food loading error:', err)
  setError(err.message || 'Food load nahi ho raha. Backend check karo.')
} finally {
  setLoading(false)
}


}, [])

const loadProviderRequests = useCallback(async (providerId) => {
if (!providerId) {
setProviderRequests([])
return
}


setRequestsLoading(true)
setRequestError('')

try {
  const response = await fetch(
    `${API}/food-request/provider/${providerId}/pending`
  )
  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Requests load failed: ${response.status}`
    )
  }

  setProviderRequests(Array.isArray(data) ? data : [])
} catch (err) {
  console.error('Provider requests error:', err)
  setRequestError(err.message || 'Requests load nahi hui.')
} finally {
  setRequestsLoading(false)
}


}, [])

const loadAcceptedRequests = useCallback(async (providerId) => {
if (!providerId) {
setAcceptedRequests([])
return
}


setAcceptedLoading(true)
setVerificationError('')

try {
  const response = await fetch(
    `${API}/food-request/provider/${providerId}/accepted`
  )
  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        `Accepted requests failed: ${response.status}`
    )
  }

  setAcceptedRequests(Array.isArray(data) ? data : [])
} catch (err) {
  console.error('Accepted requests error:', err)
  setVerificationError(err.message || 'Accepted requests load nahi hui.')
} finally {
  setAcceptedLoading(false)
}


}, [])

const loadMyRequests = useCallback(async (receiverId) => {
if (!receiverId) {
setMyRequests([])
setRequestSummary(null)
return
}


setMyRequestsLoading(true)
setMyRequestsError('')

try {
  const [requestsResponse, summaryResponse] = await Promise.all([
    fetch(`${API}/food-request/receiver/${receiverId}`),
    fetch(`${API}/food-request/receiver/${receiverId}/summary`),
  ])

  const requestsData = await readResponse(requestsResponse)
  const summaryData = await readResponse(summaryResponse)

  if (!requestsResponse.ok) {
    throw new Error(
      requestsData.message ||
        requestsData.error ||
        `Requests load failed: ${requestsResponse.status}`
    )
  }

  setMyRequests(Array.isArray(requestsData) ? requestsData : [])
  setRequestSummary(summaryResponse.ok ? summaryData : null)
} catch (err) {
  console.error('Receiver requests error:', err)
  setMyRequestsError(err.message || 'Requests load nahi hui.')
} finally {
  setMyRequestsLoading(false)
}


}, [])

useEffect(() => {
loadFoods()
}, [loadFoods])

useEffect(() => {
if (currentUser?.role === 'PROVIDER') {
loadProviderRequests(currentUser.id)
loadAcceptedRequests(currentUser.id)


  setMyRequests([])
  setRequestSummary(null)
  setMyRequestsError('')
  setMyRequestsMessage('')
} else if (currentUser?.role === 'RECEIVER') {
  loadMyRequests(currentUser.id)

  setProviderRequests([])
  setAcceptedRequests([])
  setRequestError('')
  setVerificationError('')
  setVerificationMessage('')
  setRequestMessage('')
} else {
  setProviderRequests([])
  setAcceptedRequests([])
  setMyRequests([])
  setRequestSummary(null)
  setRequestError('')
  setRequestMessage('')
  setMyRequestsError('')
  setMyRequestsMessage('')
  setVerificationError('')
  setVerificationMessage('')
}


}, [
currentUser,
loadProviderRequests,
loadAcceptedRequests,
loadMyRequests,
])

const formatDate = (date) => {
if (!date) return 'Not specified'


const parsed = new Date(date)
if (Number.isNaN(parsed.getTime())) return 'Not specified'

return parsed.toLocaleString('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})


}

const openAuth = (mode) => {
setAuthMode(mode)
setAuthForm(initialAuth)
setAuthError('')
setMessage('')
}

const handleAuth = async (event) => {
event.preventDefault()
setAuthLoading(true)
setAuthError('')
setMessage('')


const isRegister = authMode === 'register'

const payload = isRegister
  ? {
      name: authForm.name.trim(),
      email: authForm.email.trim(),
      password: authForm.password,
      role: authForm.role,
    }
  : {
      email: authForm.email.trim(),
      password: authForm.password,
    }

try {
  const response = await fetch(
    `${API}/users/${isRegister ? 'register' : 'login'}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  )

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        (response.status === 401
          ? 'Email ya password galat hai.'
          : `Request failed: ${response.status}`)
    )
  }

  const normalizedUser = normalizeUser(data)

  if (
    !normalizedUser.id ||
    !['PROVIDER', 'RECEIVER'].includes(normalizedUser.role)
  ) {
    throw new Error(
      'Login response mein user ID ya role missing hai. Backend login response check karo.'
    )
  }

  setCurrentUser(normalizedUser)
  setAuthMode('')
  setAuthForm(initialAuth)
  setMessage(isRegister ? 'Registration successful!' : 'Login successful!')
  setAuthError('')
} catch (err) {
  setAuthError(err.message || 'Authentication failed.')
} finally {
  setAuthLoading(false)
}


}

const handleLogout = () => {
setCurrentUser(null)
setMessage('Logout successful.')
setAuthError('')


setFoodMessage('')
setFoodError('')

setProviderRequests([])
setAcceptedRequests([])
setRequestError('')
setRequestMessage('')

setVerificationCodes({})
setVerificationMessage('')
setVerificationError('')

setMyRequests([])
setRequestSummary(null)
setMyRequestsError('')
setMyRequestsMessage('')


}

const handleFoodRequest = async (food) => {
if (!currentUser) {
openAuth('login')
setMessage('Food request karne ke liye login karo.')
return
}


if (currentUser.role !== 'RECEIVER') {
  setAuthError('Food request sirf RECEIVER account kar sakta hai.')
  return
}

const availableQuantity = Number(food.quantity)

if (!Number.isFinite(availableQuantity) || availableQuantity <= 0) {
  window.alert('Is food ki quantity available nahi hai.')
  return
}

const value = window.prompt(
  `Available: ${food.quantity} ${food.unit || ''}. Kitni quantity chahiye?`,
  '1'
)

if (value === null) return

const quantity = Number(value)

if (
  !Number.isFinite(quantity) ||
  quantity <= 0 ||
  quantity > availableQuantity
) {
  window.alert('Valid quantity enter karo.')
  return
}

setRequestingFoodId(food.id)
setAuthError('')
setMessage('')

try {
  const response = await fetch(`${API}/food-request/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      foodId: food.id,
      receiverId: currentUser.id,
      quantity,
    }),
  })

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed: ${response.status}`
    )
  }

  setMessage('Food request successfully submit ho gayi!')
  await loadMyRequests(currentUser.id)
  await loadFoods()

  navigate('/my-requests')
} catch (err) {
  setAuthError(err.message || 'Food request failed.')
} finally {
  setRequestingFoodId(null)
}


}

const handleRequestAction = async (requestId, action) => {
if (!currentUser || currentUser.role !== 'PROVIDER') {
setRequestError('Sirf provider request manage kar sakta hai.')
return
}


setRequestActionId(requestId)
setRequestError('')
setRequestMessage('')

try {
  const response = await fetch(
    `${API}/food-request/${action}/${requestId}`,
    { method: 'PUT' }
  )

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request action failed: ${response.status}`
    )
  }

  setRequestMessage(
    action === 'accept'
      ? `Request #${requestId} accepted successfully.`
      : `Request #${requestId} rejected. Reserved quantity restore ho gayi.`
  )

  await Promise.all([
    loadProviderRequests(currentUser.id),
    loadAcceptedRequests(currentUser.id),
    loadFoods(),
  ])
} catch (err) {
  setRequestError(err.message || 'Action complete nahi hua.')
} finally {
  setRequestActionId(null)
}


}

const handleVerifyPickup = async (requestId) => {
if (!currentUser || currentUser.role !== 'PROVIDER') {
setVerificationError('Sirf provider pickup verify kar sakta hai.')
return
}


const enteredCode = String(verificationCodes[requestId] || '').trim()

if (!/^\d{6}$/.test(enteredCode)) {
  setVerificationError('Valid 6-digit pickup code enter karo.')
  return
}

setVerifyingRequestId(requestId)
setVerificationError('')
setVerificationMessage('')

try {
  const response = await fetch(
    `${API}/food-request/verify/${requestId}/${currentUser.id}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pickupCode: enteredCode }),
    }
  )

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Verification failed: ${response.status}`
    )
  }

  setVerificationMessage(
    `Request #${requestId} successfully completed. Pickup verified!`
  )

  setVerificationCodes((previous) => ({
    ...previous,
    [requestId]: '',
  }))

  await loadAcceptedRequests(currentUser.id)
  await loadFoods()
} catch (err) {
  setVerificationError(err.message || 'Pickup verification failed.')
} finally {
  setVerifyingRequestId(null)
}


}

const handleCancelRequest = async (requestId) => {
if (!currentUser || currentUser.role !== 'RECEIVER') {
setMyRequestsError('Sirf receiver apni request cancel kar sakta hai.')
return
}


setCancelRequestId(requestId)
setMyRequestsError('')
setMyRequestsMessage('')

try {
  const response = await fetch(
    `${API}/food-request/cancel/${requestId}/${currentUser.id}`,
    { method: 'PUT' }
  )

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Cancel failed: ${response.status}`
    )
  }

  setMyRequestsMessage(
    `Request #${requestId} cancel ho gayi. Reserved quantity restore ho gayi.`
  )

  await loadMyRequests(currentUser.id)
  await loadFoods()
} catch (err) {
  setMyRequestsError(err.message || 'Request cancel nahi hui.')
} finally {
  setCancelRequestId(null)
}


}

const getCurrentLocation = (target = 'receiver') => {
if (!navigator.geolocation) {
const text = 'Is browser mein location support nahi hai.'
if (target === 'food') setFoodError(text)
else setLocationMessage(text)
return
}


if (target === 'food') setFoodError('')
else setLocationMessage('')

setLocationLoading(true)

navigator.geolocation.getCurrentPosition(
  (position) => {
    const latitude = Number(position.coords.latitude.toFixed(7))
    const longitude = Number(position.coords.longitude.toFixed(7))

    if (target === 'food') {
      setFoodForm((previous) => ({
        ...previous,
        latitude: String(latitude),
        longitude: String(longitude),
      }))

      setFoodMessage(
        'Pickup coordinates current location se fill ho gaye. Address bhi verify/enter karo.'
      )
    } else {
      setReceiverLocation({ latitude, longitude })
      setLocationMessage(
        'Current location mil gayi. Food distances calculate ho rahe hain.'
      )
    }

    setLocationLoading(false)
  },
  (geoError) => {
    const reason =
      geoError.code === 1
        ? 'Location permission allow karo, phir dobara try karo.'
        : geoError.code === 2
          ? 'Current location available nahi hai. Device location on karke try karo.'
          : 'Location request timeout ho gayi. Dobara try karo.'

    if (target === 'food') setFoodError(reason)
    else setLocationMessage(reason)

    setLocationLoading(false)
  },
  { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
)


}

const getFoodDistance = (item) => {
  console.log("Receiver:", receiverLocation);

  console.log("Food coordinates:", {
    latitude: item.latitude,
    longitude: item.longitude
  });

  if (!receiverLocation) return null;

  if (!validCoordinates(item.latitude, item.longitude)) {
    return null;
  }

  return calculateDistanceKm(
    receiverLocation.latitude,
    receiverLocation.longitude,
    item.latitude,
    item.longitude
  );
};



const handleFoodUpload = async (event) => {
event.preventDefault()


setFoodError('')
setFoodMessage('')

if (!currentUser || currentUser.role !== 'PROVIDER') {
  setFoodError('Food upload ke liye PROVIDER account chahiye.')
  return
}

const quantity = Number(foodForm.quantity)
const temperature = Number(foodForm.storageTemperature)

if (!Number.isFinite(quantity) || quantity <= 0) {
  setFoodError('Quantity zero se zyada honi chahiye.')
  return
}

if (!Number.isFinite(temperature)) {
  setFoodError('Valid storage temperature enter karo.')
  return
}

if (!foodForm.preparationDate) {
  setFoodError('Preparation date select karo.')
  return
}

if (!foodForm.foodName.trim()) {
  setFoodError('Food name enter karo.')
  return
}

if (!foodForm.categoryName.trim()) {
  setFoodError('Food category enter karo.')
  return
}

if (!foodForm.pickupAddress.trim()) {
  setFoodError('Pickup address enter karo.')
  return
}

if (!validCoordinates(foodForm.latitude, foodForm.longitude)) {
  setFoodError(
    'Valid pickup latitude aur longitude enter karo, ya Use Current Location button dabao.'
  )
  return
}

const preparationDate = new Date(foodForm.preparationDate)

if (Number.isNaN(preparationDate.getTime())) {
  setFoodError('Valid preparation date select karo.')
  return
}

const payload = {
  providerId: currentUser.id,
  foodName: foodForm.foodName.trim(),
  foodType: foodForm.foodType,
  categoryName: foodForm.categoryName.trim(),
  quantity,
  unit: foodForm.unit,
  description: foodForm.description.trim(),
  preparationDate: preparationDate.toISOString(),
  storageTemperature: temperature,
  storageCondition: foodForm.storageCondition,
  pickupAddress: foodForm.pickupAddress.trim(),
  latitude: Number(foodForm.latitude),
  longitude: Number(foodForm.longitude),
}

setFoodLoading(true)

try {
  const response = await fetch(`${API}/food/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  const data = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Upload failed: ${response.status}`
    )
  }

  setShowFoodForm(false)
  setFoodForm(initialFood())

  setFoodMessage(
    `Food uploaded successfully! Expiry: ${
      data.expiryDate
        ? formatDate(data.expiryDate)
        : 'food record mein check karein'
    }`
  )

  await loadFoods()
  await loadProviderRequests(currentUser.id)
} catch (err) {
  console.error('Food upload error:', err)
  setFoodError(err.message || 'Food upload nahi ho paya.')
} finally {
  setFoodLoading(false)
}


}

const inputStyle = {
display: 'block',
width: '100%',
boxSizing: 'border-box',
padding: '11px 12px',
margin: '7px 0 16px',
border: '1px solid #d0d5dd',
borderRadius: '7px',
fontSize: '15px',
background: '#fff',
color: '#222',
}

const overlayStyle = {
position: 'fixed',
inset: 0,
zIndex: 1000,
background: 'rgba(0,0,0,0.6)',
display: 'flex',
alignItems: 'center',
justifyContent: 'center',
padding: '20px',
}

const dialogStyle = {
position: 'relative',
width: '100%',
maxWidth: '500px',
maxHeight: '90vh',
overflowY: 'auto',
boxSizing: 'border-box',
padding: '28px',
background: '#fff',
color: '#222',
borderRadius: '16px',
}

return (
<div className="app">
<nav className="navbar">
<NavLink to="/" className="logo">
<span className="logo-icon">♻</span> Food<span>Rescue</span>
</NavLink>


    <div className="nav-links">
      <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>Home</NavLink>
      <NavLink to="/find-food" className={({ isActive }) => isActive ? 'active' : ''}>Find Food</NavLink>
      <NavLink to="/how-it-works" className={({ isActive }) => isActive ? 'active' : ''}>How It Works</NavLink>

      {currentUser?.role === 'PROVIDER' && (
        <NavLink to="/provider-requests" className={({ isActive }) => isActive ? 'active' : ''}>
          Requests
        </NavLink>
      )}

      {currentUser?.role === 'RECEIVER' && (
        <NavLink to="/my-requests" className={({ isActive }) => isActive ? 'active' : ''}>
          My Requests
        </NavLink>
      )}
    </div>

    <div className="nav-actions">
      {currentUser ? (
        <>
          {currentUser.role === 'PROVIDER' && (
            <button
              className="primary-btn"
              onClick={() => {
                setFoodError('')
                setFoodMessage('')
                setFoodForm(initialFood())
                setShowFoodForm(true)
              }}
            >
              + Upload Food
            </button>
          )}

          <span>
            Hi, {currentUser.name} ({currentUser.role})
          </span>

          <button className="login-btn" onClick={handleLogout}>
            Logout
          </button>
        </>
      ) : (
        <>
          <button className="login-btn" onClick={() => openAuth('login')}>
            Login
          </button>

          <button
            className="primary-btn"
            onClick={() => openAuth('register')}
          >
            Get Started ↗
          </button>
        </>
      )}
    </div>
  </nav>

  {message && (
    <p role="status" style={{ textAlign: 'center', color: '#176534' }}>
      {message}
    </p>
  )}

  {authError && !authMode && (
    <p role="alert" style={{ textAlign: 'center', color: 'red' }}>
      {authError}{' '}
      <button onClick={() => setAuthError('')}>Close</button>
    </p>
  )}

  {foodMessage && (
    <p role="status" style={{ textAlign: 'center', color: '#176534' }}>
      {foodMessage}
    </p>
  )}

  {foodError && !showFoodForm && (
    <p role="alert" style={{ textAlign: 'center', color: 'red' }}>
      {foodError}{' '}
      <button onClick={() => setFoodError('')}>Close</button>
    </p>
  )}

  <main>
    {pageLoading ? (
      <PageLoader />
    ) : (
      <>
    {pathname === '/provider-requests' && currentUser?.role === 'PROVIDER' && (
      <section
        id="provider-requests"
        style={{
          maxWidth: '1200px',
          margin: '30px auto',
          padding: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <div>
            <div className="eyebrow">PROVIDER DASHBOARD</div>
            <h2>Incoming Food Requests</h2>
            <p>
              Provider ID: <strong>{currentUser.id}</strong>. Receivers ki
              pending requests yahan accept ya reject karo.
            </p>
          </div>

          <button
            className="outline-btn"
            onClick={() => loadProviderRequests(currentUser.id)}
            disabled={requestsLoading}
          >
            {requestsLoading ? 'Loading...' : 'Refresh Requests ↻'}
          </button>
        </div>

        {requestMessage && (
          <p role="status" style={{ color: 'green' }}>
            {requestMessage}
          </p>
        )}

        {requestError && (
          <p role="alert" style={{ color: 'red' }}>
            {requestError}
          </p>
        )}

        {requestsLoading && <p>Requests load ho rahi hain...</p>}

        {!requestsLoading &&
          !requestError &&
          providerRequests.length === 0 && (
            <p>Abhi koi pending request nahi hai.</p>
          )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '16px',
            marginTop: '20px',
          }}
        >
          {providerRequests.map((request) => {
            const requestedFood = foods.find(
              (item) =>
                Number(item.id) ===
                Number(request.foodId ?? request.food?.id)
            )

            return (
              <article
                key={request.id}
                style={{
                  padding: '20px',
                  border: '1px solid #d9e2d9',
                  borderRadius: '12px',
                  background: '#fff',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
                }}
              >
                <h3>Food Request #{request.id}</h3>

                <p>
                  <strong>Food:</strong>{' '}
                  {requestedFood?.foodName ||
                    request.foodName ||
                    `Food ID ${request.foodId ?? request.food?.id ?? 'Unknown'}`}
                </p>

                <p>
                  <strong>Food ID:</strong>{' '}
                  {request.foodId ?? request.food?.id ?? 'Not returned'}
                </p>

                <p>
                  <strong>Receiver ID:</strong>{' '}
                  {request.receiverId ??
                    request.receiver?.id ??
                    'Not returned by API'}
                </p>

                <p>
                  <strong>Requested quantity:</strong> {request.quantity}{' '}
                  {requestedFood?.unit || request.unit || ''}
                </p>

                <p>
                  <strong>Current available:</strong>{' '}
                  {requestedFood
                    ? `${requestedFood.quantity} ${requestedFood.unit || ''}`
                    : 'Refresh food list to check'}
                </p>

                <p>
                  <strong>Request date:</strong>{' '}
                  {formatDate(request.requestDate)}
                </p>

                <p>
                  <strong>Status:</strong> {request.status}
                </p>

                <div
                  style={{
                    display: 'flex',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginTop: '16px',
                  }}
                >
                  <button
                    className="primary-btn"
                    disabled={requestActionId !== null}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Request #${request.id} accept karni hai?`
                        )
                      ) {
                        handleRequestAction(request.id, 'accept')
                      }
                    }}
                  >
                    {requestActionId === request.id
                      ? <LoadingSpinner label="Processing..." />
                      : '✓ Accept'}
                  </button>

                  <button
                    className="outline-btn"
                    disabled={requestActionId !== null}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Request #${request.id} reject karni hai?`
                        )
                      ) {
                        handleRequestAction(request.id, 'reject')
                      }
                    }}
                  >
                    {requestActionId === request.id
                      ? <LoadingSpinner label="Processing..." />
                      : 'Reject'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>

        <hr
          style={{
            margin: '35px 0',
            border: 'none',
            borderTop: '1px solid #ddd',
          }}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2>Accepted Requests</h2>
            <p>
              Receiver se food collect karte waqt uska pickup code verify
              karo.
            </p>
          </div>

          <button
            className="outline-btn"
            onClick={() => loadAcceptedRequests(currentUser.id)}
            disabled={acceptedLoading}
          >
            {acceptedLoading
              ? 'Loading...'
              : 'Refresh Accepted Requests ↻'}
          </button>
        </div>

        {verificationMessage && (
          <p role="status" style={{ color: 'green' }}>
            {verificationMessage}
          </p>
        )}

        {verificationError && (
          <p role="alert" style={{ color: 'red' }}>
            {verificationError}
          </p>
        )}

        {acceptedLoading && (
          <p>Accepted requests load ho rahi hain...</p>
        )}

        {!acceptedLoading && acceptedRequests.length === 0 && (
          <p>
            Abhi koi accepted request pending pickup verification nahi
            hai.
          </p>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '16px',
            marginTop: '20px',
          }}
        >
          {acceptedRequests.map((request) => {
            const requestedFood = foods.find(
              (item) =>
                Number(item.id) ===
                Number(request.foodId ?? request.food?.id)
            )

            return (
              <article
                key={request.id}
                style={{
                  padding: '20px',
                  border: '1px solid #b7dfc2',
                  borderRadius: '12px',
                  background: '#fff',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
                }}
              >
                <h3>Request #{request.id}</h3>

                <p>
                  <strong>Food:</strong>{' '}
                  {requestedFood?.foodName ||
                    request.foodName ||
                    `Food ID ${request.foodId ?? request.food?.id ?? 'Unknown'}`}
                </p>

                <p>
                  <strong>Receiver ID:</strong>{' '}
                  {request.receiverId ?? request.receiver?.id ?? 'Not returned'}
                </p>

                <p>
                  <strong>Quantity:</strong> {request.quantity}{' '}
                  {requestedFood?.unit || request.unit || ''}
                </p>

                <p>
                  <strong>Request date:</strong>{' '}
                  {formatDate(request.requestDate)}
                </p>

                <p>
                  <strong>Status:</strong>{' '}
                  <span style={{ color: '#176534', fontWeight: 'bold' }}>
                    {request.status}
                  </span>
                </p>

                <label htmlFor={`pickup-code-${request.id}`}>
                  Enter Receiver's 6-digit Pickup Code
                </label>

                <input
                  id={`pickup-code-${request.id}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={verificationCodes[request.id] || ''}
                  onChange={(event) => {
                    const value = event.target.value
                      .replace(/\D/g, '')
                      .slice(0, 6)

                    setVerificationCodes((previous) => ({
                      ...previous,
                      [request.id]: value,
                    }))
                  }}
                  style={{
                    ...inputStyle,
                    letterSpacing: '5px',
                    textAlign: 'center',
                    fontSize: '20px',
                    fontWeight: 'bold',
                  }}
                />

                <button
                  className="primary-btn"
                  style={{ width: '100%' }}
                  disabled={verifyingRequestId !== null}
                  onClick={() => handleVerifyPickup(request.id)}
                >
                  {verifyingRequestId === request.id
                    ? <LoadingSpinner label="Verifying..." />
                    : '✓ Verify Pickup'}
                </button>
              </article>
            )
          })}
        </div>
      </section>
    )}

    {pathname === '/my-requests' && currentUser?.role === 'RECEIVER' && (
      <section
        id="my-requests"
        style={{
          maxWidth: '1200px',
          margin: '30px auto',
          padding: '24px',
        }}
      >
        <div className="eyebrow">RECEIVER DASHBOARD</div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2>My Food Requests</h2>
            <p>
              Apni food requests aur unka current status yahan check karo.
            </p>
          </div>

          <button
            className="outline-btn"
            onClick={() => loadMyRequests(currentUser.id)}
            disabled={myRequestsLoading}
          >
            {myRequestsLoading
              ? 'Loading...'
              : 'Refresh My Requests ↻'}
          </button>
        </div>

        {requestSummary &&
          typeof requestSummary === 'object' &&
          !Array.isArray(requestSummary) && (
            <div
              style={{
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap',
                margin: '20px 0',
              }}
            >
              {Object.entries(requestSummary).map(([key, value]) => (
                <div
                  key={key}
                  style={{
                    padding: '14px 18px',
                    border: '1px solid #d9e2d9',
                    borderRadius: '10px',
                    background: '#fff',
                  }}
                >
                  <strong>{String(value ?? 0)}</strong>
                  <p
                    style={{
                      margin: '5px 0 0',
                      textTransform: 'capitalize',
                    }}
                  >
                    {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                  </p>
                </div>
              ))}
            </div>
          )}

        {myRequestsMessage && (
          <p role="status" style={{ color: 'green' }}>
            {myRequestsMessage}
          </p>
        )}

        {myRequestsError && (
          <p role="alert" style={{ color: 'red' }}>
            {myRequestsError}
          </p>
        )}

        {myRequestsLoading && <p>Requests load ho rahi hain...</p>}

        {!myRequestsLoading &&
          !myRequestsError &&
          myRequests.length === 0 && (
            <p>Abhi tumhari koi food request nahi hai.</p>
          )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '16px',
            marginTop: '20px',
          }}
        >
          {myRequests.map((request) => {
            const requestedFood = foods.find(
              (item) =>
                Number(item.id) ===
                Number(request.foodId ?? request.food?.id)
            )

            const status = String(request.status || '').toUpperCase()
            const pending = status === 'PENDING'
            const accepted = status === 'ACCEPTED'

            return (
              <article
                key={request.id}
                style={{
                  padding: '20px',
                  border: '1px solid #d9e2d9',
                  borderRadius: '12px',
                  background: '#fff',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
                }}
              >
                <h3>Request #{request.id}</h3>

                <p>
                  <strong>Food:</strong>{' '}
                  {requestedFood?.foodName ||
                    request.foodName ||
                    `Food ID ${request.foodId ?? request.food?.id ?? 'Unknown'}`}
                </p>

                <p>
                  <strong>Requested quantity:</strong> {request.quantity}{' '}
                  {requestedFood?.unit || request.unit || ''}
                </p>

                <p>
                  <strong>Request date:</strong>{' '}
                  {formatDate(request.requestDate)}
                </p>

                <p>
                  <strong>Status:</strong>{' '}
                  <span style={{ fontWeight: 700 }}>{request.status || 'UNKNOWN'}</span>
                </p>

                {accepted && request.pickupCode && (
                  <div
                    style={{
                      marginTop: '18px',
                      padding: '18px',
                      background: '#eaf7ee',
                      border: '1px solid #b7dfc2',
                      borderRadius: '12px',
                    }}
                  >
                    <h3
                      style={{
                        color: '#176534',
                        margin: '0 0 10px',
                      }}
                    >
                      Pickup Verification Code
                    </h3>

                    <h2
                      style={{
                        fontSize: '32px',
                        letterSpacing: '8px',
                        color: '#176534',
                        margin: '10px 0',
                      }}
                    >
                      {request.pickupCode}
                    </h2>

                    <p style={{ margin: 0, color: '#345b40' }}>
                      Show this 6-digit code to the provider when
                      collecting your food.
                    </p>
                  </div>
                )}

                {pending && (
                  <button
                    className="outline-btn"
                    disabled={cancelRequestId !== null}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Request #${request.id} cancel karni hai?`
                        )
                      ) {
                        handleCancelRequest(request.id)
                      }
                    }}
                  >
                    {cancelRequestId === request.id
                      ? <LoadingSpinner label="Cancelling..." />
                      : 'Cancel Request'}
                  </button>
                )}

                {status === 'COMPLETED' && (
                  <p style={{ color: '#176534', fontWeight: 'bold' }}>
                    ✓ Food pickup successfully completed.
                  </p>
                )}

                {status === 'REJECTED' && (
                  <p style={{ color: '#b42318', fontWeight: 'bold' }}>
                    This request was rejected by the provider.
                  </p>
                )}

                {status === 'CANCELLED' && (
                  <p>This request has been cancelled.</p>
                )}
              </article>
            )
          })}
        </div>
      </section>
    )}

    {pathname === '/' && (
      <>
    <section className="hero" id="home">
      <div className="hero-content">
        <div className="eyebrow">
          <span className="live-dot"></span> LESS WASTE, MORE HOPE
        </div>

        <h1>
          Good food deserves
          <br />a <span>second chance.</span>
        </h1>

        <p>
          Connecting surplus food with people who need it. Together, we
          can reduce food waste and make every meal count.
        </p>

        <div className="hero-buttons">
          <button
            className="primary-btn large"
            onClick={() => navigate('/find-food')}
          >
            Explore Available Food →
          </button>

          <button
            className="outline-btn large"
            onClick={() => {
              if (!currentUser) {
                openAuth('register')
              } else if (currentUser.role === 'PROVIDER') {
                setFoodError('')
                setFoodForm(initialFood())
                setShowFoodForm(true)
              } else {
                setAuthError(
                  'Food donate karne ke liye PROVIDER account chahiye.'
                )
              }
            }}
          >
            Donate Food +
          </button>
        </div>

        <div className="hero-stats">
          <div>
            <strong>
              {foods.length}
              <span>+</span>
            </strong>
            <small>Available food items</small>
          </div>

          <div>
            <strong>2</strong>
            <small>Ways to participate</small>
          </div>

          <div>
            <strong>1</strong>
            <small>Shared mission</small>
          </div>
        </div>
      </div>

      <div className="hero-visual">
        <div className="image-card">
          <img
            src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85"
            alt="Fresh healthy food"
          />

          <div className="floating-card">
            <div className="floating-icon">♡</div>
            <div>
              <strong>Every meal matters</strong>
              <small>Share food. Spread hope.</small>
            </div>
          </div>

          <div className="image-label">
            🌱 Small actions. Big impact.
          </div>
        </div>

        <div className="decor-circle"></div>
      </div>
    </section>

    <section className="impact-strip">
      <p>GOOD FOOD SHOULD FEED PEOPLE, NOT LANDFILLS.</p>
      <span>♻ Reduce waste</span>
      <span>♡ Support communities</span>
      <span>🌍 Protect our planet</span>
    </section>

      </>
    )}

    {pathname === '/find-food' && (
      <>
    <section className="food-section" id="food">
      <div className="section-heading">
        <div>
          <div className="eyebrow">DISCOVER & RESCUE</div>
          <h2>
            Food waiting for <span>a new home.</span>
          </h2>
          <p>Live food inventory shared by our community.</p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <button
            className="outline-btn"
            onClick={() => getCurrentLocation('receiver')}
            disabled={locationLoading}
          >
            {locationLoading
              ? <LoadingSpinner label="Getting location..." />
              : receiverLocation
                ? 'Refresh my location'
                : 'Use my location 📍'}
          </button>

          <button
            className="outline-btn"
            onClick={loadFoods}
            disabled={loading}
          >
            {loading ? <LoadingSpinner label="Refreshing..." /> : 'Refresh food ↻'}
          </button>
        </div>
      </div>

      {locationMessage && <p role="status">{locationMessage}</p>}

      {loading && <FoodSkeleton />}

      {!loading && error && (
        <div>
          <p>{error}</p>
          <button className="outline-btn" onClick={loadFoods}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && foods.length === 0 && (
        <p>No available food items at the moment.</p>
      )}

      {!loading && !error && foods.length > 0 && (
        <div className="food-grid">
          {foods.map((food) => {
            const distance = getFoodDistance(food)
            const hasFoodCoordinates = validCoordinates(
              food.latitude,
              food.longitude
            )

            const mapsUrl =
              receiverLocation && hasFoodCoordinates
                ? `https://www.google.com/maps/dir/?api=1&origin=${receiverLocation.latitude},${receiverLocation.longitude}&destination=${food.latitude},${food.longitude}&travelmode=driving`
                : null

            return (
              <article className="food-card" key={food.id}>
                <FoodImage foodName={food.foodName} />

                <div className="food-info">
                  <span className="food-tag">
                    {food.categoryName ||
                      food.category ||
                      food.foodType ||
                      'Available food'}
                  </span>

                  <h3>{food.foodName}</h3>

                  <p>
                    {food.description || 'Shared by our community.'}
                  </p>

                  <p>
                    <strong>Quantity:</strong> {food.quantity} {food.unit}
                  </p>

                  <p>
                    <strong>Food type:</strong>{' '}
                    {food.foodType || 'Not specified'}
                  </p>

                  <p>
                    <strong>Expires:</strong> {formatDate(food.expiryDate)}
                  </p>

                  <p>
                    <strong>Pickup address:</strong>{' '}
                    {food.pickupAddress ||
                      'Provider has not added an address yet.'}
                  </p>

                  <p>
                    <strong>Distance:</strong>{' '}
                    {distance === null
                      ? receiverLocation
                        ? 'Location not provided by provider'
                        : 'Use my location to calculate'
                      : `${distance.toFixed(1)} km (straight-line estimate)`}
                  </p>

                  {mapsUrl && (
                    <p>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        📍 Get Directions in Google Maps
                      </a>
                    </p>
                  )}

                  <div className="food-bottom">
                    <span>♻ {food.status}</span>

                    {currentUser?.role === 'PROVIDER' ? (
                      <button
                        onClick={() => {
                          setFoodError('')
                          setFoodMessage('')
                          setFoodForm(initialFood())
                          setShowFoodForm(true)
                        }}
                      >
                        Upload food →
                      </button>
                    ) : (
                      <button
                        disabled={
                          requestingFoodId === food.id ||
                          Number(food.quantity) <= 0
                        }
                        onClick={() => handleFoodRequest(food)}
                      >
                        {requestingFoodId === food.id
                          ? <LoadingSpinner label="Requesting..." />
                          : Number(food.quantity) <= 0
                            ? 'Out of stock'
                            : 'Request food →'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>

      </>
    )}

    {pathname === '/how-it-works' && (
      <>
    <section className="how-section" id="how">
      <div className="eyebrow">SIMPLE & MEANINGFUL</div>
      <h2>
        Three steps. <span>One better world.</span>
      </h2>

      <div className="steps-grid">
        <div className="step-card">
          <div className="step-number">01</div>
          <h3>Share surplus food</h3>
          <p>
            Providers list extra food with quantity and expiry information.
          </p>
        </div>

        <div className="step-card">
          <div className="step-number">02</div>
          <h3>Find and request</h3>
          <p>
            Receivers explore available food and request the quantity they
            need.
          </p>
        </div>

        <div className="step-card">
          <div className="step-number">03</div>
          <h3>Rescue and redistribute</h3>
          <p>
            Help suitable surplus food reach people instead of landfills.
          </p>
        </div>
      </div>
    </section>
      </>
    )}

      {pathname === '/my-requests' && currentUser?.role !== 'RECEIVER' && (
        <section className="route-message">
          <h2>Receiver access required</h2>
          <p>Please log in with a Receiver account to view your requests.</p>
          {!currentUser && <button className="primary-btn" onClick={() => openAuth('login')}>Login</button>}
        </section>
      )}

      {pathname === '/provider-requests' && currentUser?.role !== 'PROVIDER' && (
        <section className="route-message">
          <h2>Provider access required</h2>
          <p>Please log in with a Provider account to manage food requests.</p>
          {!currentUser && <button className="primary-btn" onClick={() => openAuth('login')}>Login</button>}
        </section>
      )}

      {!['/', '/find-food', '/how-it-works', '/my-requests', '/provider-requests'].includes(pathname) && (
        <section className="route-message">
          <h2>Page not found</h2>
          <p>The page you are looking for does not exist.</p>
          <button className="primary-btn" onClick={() => navigate('/')}>Go Home</button>
        </section>
      )}
      </>
    )}
  </main>

  <footer className="footer">
    <NavLink to="/" className="logo">
      <span className="logo-icon">♻</span> Food<span>Rescue</span>
    </NavLink>

    <p>Making every meal count. 🌱</p>

    <small>
      Smart Food Wastage Management & Redistribution System
    </small>
  </footer>

  {authMode && (
    <div style={overlayStyle} onClick={() => setAuthMode('')}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        style={dialogStyle}
      >
        <button
          type="button"
          onClick={() => setAuthMode('')}
          style={{ float: 'right', cursor: 'pointer' }}
        >
          ×
        </button>

        <h2>
          {authMode === 'register' ? 'Create Account' : 'Welcome Back'}
        </h2>

        <p>
          {authMode === 'register'
            ? 'Join the FoodRescue community.'
            : 'Login to continue to FoodRescue.'}
        </p>

        {authError && (
          <p role="alert" style={{ color: 'red' }}>
            {authError}
          </p>
        )}

        <form onSubmit={handleAuth}>
          {authMode === 'register' && (
            <>
              <label htmlFor="name">Full name</label>

              <input
                id="name"
                name="name"
                autoComplete="name"
                placeholder="Enter your name"
                value={authForm.name}
                onChange={(e) =>
                  setAuthForm({ ...authForm, name: e.target.value })
                }
                required
                minLength={2}
                style={inputStyle}
              />

              <label htmlFor="role">Account type</label>

              <select
                id="role"
                value={authForm.role}
                onChange={(e) =>
                  setAuthForm({ ...authForm, role: e.target.value })
                }
                style={inputStyle}
              >
                <option value="RECEIVER">Receiver - Request food</option>
                <option value="PROVIDER">Provider - Share food</option>
              </select>
            </>
          )}

          <label htmlFor="email">Email address</label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={authForm.email}
            onChange={(e) =>
              setAuthForm({ ...authForm, email: e.target.value })
            }
            required
            style={inputStyle}
          />

          <label htmlFor="password">Password</label>

          <input
            id="password"
            type="password"
            autoComplete={
              authMode === 'register'
                ? 'new-password'
                : 'current-password'
            }
            placeholder="Enter your password"
            value={authForm.password}
            onChange={(e) =>
              setAuthForm({ ...authForm, password: e.target.value })
            }
            required
            minLength={authMode === 'register' ? 8 : undefined}
            style={inputStyle}
          />

          <button
            type="submit"
            className="primary-btn"
            disabled={authLoading}
            style={{
              width: '100%',
              padding: '12px',
              marginTop: '12px',
            }}
          >
            {authLoading
              ? <LoadingSpinner label="Please wait..." />
              : authMode === 'register'
                ? 'Create Account'
                : 'Login'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '18px' }}>
          {authMode === 'register'
            ? 'Already have an account? '
            : "Don't have an account? "}

          <button
            type="button"
            onClick={() =>
              openAuth(authMode === 'register' ? 'login' : 'register')
            }
            style={{
              border: 'none',
              background: 'transparent',
              color: '#21834a',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            {authMode === 'register' ? 'Login' : 'Register'}
          </button>
        </p>
      </div>
    </div>
  )}

  {showFoodForm && (
    <div
      style={overlayStyle}
      onClick={() => setShowFoodForm(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        style={dialogStyle}
      >
        <button
          type="button"
          onClick={() => setShowFoodForm(false)}
          style={{ float: 'right', cursor: 'pointer' }}
        >
          ×
        </button>

        <h2>Upload Surplus Food</h2>
        <p>Food details enter karo. Expiry backend ML se calculate karega.</p>

        {foodError && (
          <p role="alert" style={{ color: 'red' }}>
            {foodError}
          </p>
        )}

        <form onSubmit={handleFoodUpload}>
          <label htmlFor="foodName">Food name</label>

          <input
            id="foodName"
            name="foodName"
            style={inputStyle}
            value={foodForm.foodName}
            onChange={(e) =>
              setFoodForm({ ...foodForm, foodName: e.target.value })
            }
            placeholder="Example: Biryani"
            required
          />

          <label htmlFor="foodType">Food type</label>

          <select
            id="foodType"
            style={inputStyle}
            value={foodForm.foodType}
            onChange={(e) =>
              setFoodForm({ ...foodForm, foodType: e.target.value })
            }
          >
            <option value="Cooked">Cooked food</option>
            <option value="Spicy">Spicy food</option>
            <option value="Fresh">Fresh food</option>
            <option value="Packaged">Packaged food</option>
            <option value="Bakery">Bakery food</option>
          </select>

          <label htmlFor="categoryName">Category</label>

          <input
            id="categoryName"
            style={inputStyle}
            value={foodForm.categoryName}
            onChange={(e) =>
              setFoodForm({ ...foodForm, categoryName: e.target.value })
            }
            placeholder="Example: Rice, Snacks, Vegetables"
            required
          />

          <label htmlFor="quantity">Quantity</label>

          <input
            id="quantity"
            type="number"
            min="0.01"
            step="any"
            style={inputStyle}
            value={foodForm.quantity}
            onChange={(e) =>
              setFoodForm({ ...foodForm, quantity: e.target.value })
            }
            required
          />

          <label htmlFor="unit">Unit</label>

          <select
            id="unit"
            style={inputStyle}
            value={foodForm.unit}
            onChange={(e) =>
              setFoodForm({ ...foodForm, unit: e.target.value })
            }
          >
            <option value="PLATE">Plate</option>
            <option value="KG">Kilogram</option>
            <option value="PACKET">Packet</option>
            <option value="PIECE">Piece</option>
            <option value="LITRE">Litre</option>
          </select>

          <label htmlFor="description">Description</label>

          <textarea
            id="description"
            style={{ ...inputStyle, minHeight: '80px' }}
            value={foodForm.description}
            onChange={(e) =>
              setFoodForm({ ...foodForm, description: e.target.value })
            }
            placeholder="Food details and ingredients"
          />

          <label htmlFor="preparationDate">
            Preparation date and time
          </label>

          <input
            id="preparationDate"
            type="datetime-local"
            style={inputStyle}
            value={foodForm.preparationDate}
            onChange={(e) =>
              setFoodForm({
                ...foodForm,
                preparationDate: e.target.value,
              })
            }
            required
          />

          <label htmlFor="storageTemperature">
            Storage temperature (°C)
          </label>

          <input
            id="storageTemperature"
            type="number"
            step="any"
            style={inputStyle}
            value={foodForm.storageTemperature}
            onChange={(e) =>
              setFoodForm({
                ...foodForm,
                storageTemperature: e.target.value,
              })
            }
            required
          />

          <label htmlFor="storageCondition">Storage condition</label>

          <select
            id="storageCondition"
            style={inputStyle}
            value={foodForm.storageCondition}
            onChange={(e) =>
              setFoodForm({
                ...foodForm,
                storageCondition: e.target.value,
              })
            }
          >
            <option value="Covered">Covered</option>
            <option value="Uncovered">Uncovered</option>
          </select>

          <hr style={{ margin: '20px 0' }} />

          <h3>Food pickup location</h3>

          <p>
            Receiver ko pickup point aur distance dikhane ke liye exact
            location enter karo.
          </p>

          <label htmlFor="pickupAddress">Pickup address</label>

          <textarea
            id="pickupAddress"
            style={{ ...inputStyle, minHeight: '75px' }}
            value={foodForm.pickupAddress}
            onChange={(e) =>
              setFoodForm({
                ...foodForm,
                pickupAddress: e.target.value,
              })
            }
            placeholder="House/building, street, area, city"
            required
          />

          <button
            type="button"
            className="outline-btn"
            onClick={() => getCurrentLocation('food')}
            disabled={locationLoading}
            style={{ width: '100%', marginBottom: '12px' }}
          >
            {locationLoading
              ? <LoadingSpinner label="Getting location..." />
              : '📍 Use Current Location for Coordinates'}
          </button>

          <label htmlFor="latitude">Latitude</label>

          <input
            id="latitude"
            type="number"
            step="any"
            min="-90"
            max="90"
            style={inputStyle}
            value={foodForm.latitude}
            onChange={(e) =>
              setFoodForm({ ...foodForm, latitude: e.target.value })
            }
            placeholder="Example: 28.367"
            required
          />

          <label htmlFor="longitude">Longitude</label>

          <input
            id="longitude"
            type="number"
            step="any"
            min="-180"
            max="180"
            style={inputStyle}
            value={foodForm.longitude}
            onChange={(e) =>
              setFoodForm({ ...foodForm, longitude: e.target.value })
            }
            placeholder="Example: 77.541"
            required
          />

          <button
            type="submit"
            className="primary-btn"
            disabled={foodLoading}
            style={{
              width: '100%',
              padding: '13px',
              marginTop: '12px',
            }}
          >
            {foodLoading ? <LoadingSpinner label="Uploading food..." /> : 'Upload Food'}
          </button>
        </form>
      </div>
    </div>
  )}
</div>


)
}

export default App