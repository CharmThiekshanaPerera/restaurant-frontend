import React, { useState, useEffect, createContext, useContext } from 'react';
import axios from 'axios';
import './App.css';

// API Base URL
const API_BASE = 'http://localhost:8000/api';

// Create Axios instance
const api = axios.create({
  baseURL: API_BASE,
});

// Auth Context
const AuthContext = createContext();

// Main App Component
function App() {
  const [currentView, setCurrentView] = useState('home');
  const [user, setUser] = useState(null);
  const [userType, setUserType] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(false);
  const [menuItems, setMenuItems] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [orders, setOrders] = useState([]);

  // Set auth token for requests
  useEffect(() => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserProfile();
    } else {
      delete api.defaults.headers.common['Authorization'];
    }
  }, [token]);

  // Fetch initial data
  useEffect(() => {
    fetchMenuItems();
    fetchRestaurants();
    fetchCategories();
    if (token) {
      fetchCart();
      fetchOrders();
    }
  }, [token]);

  const fetchUserProfile = async () => {
    try {
      let response;
      if (userType === 'customer') {
        response = await api.get('/customers/profile');
        setUser(response.data);
      } else if (userType === 'restaurant_owner') {
        response = await api.get('/restaurant-owners/profile');
        setUser(response.data);
      } else if (userType === 'admin') {
        response = await api.get('/admin/profile');
        setUser(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      logout();
    }
  };

  const fetchMenuItems = async () => {
    try {
      const response = await api.get('/menu-items');
      setMenuItems(response.data);
    } catch (error) {
      console.error('Failed to fetch menu items:', error);
    }
  };

  const fetchRestaurants = async () => {
    try {
      const response = await api.get('/restaurants');
      setRestaurants(response.data);
    } catch (error) {
      console.error('Failed to fetch restaurants:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const fetchCart = async () => {
    try {
      const response = await api.get('/cart');
      setCart(response.data);
    } catch (error) {
      console.error('Failed to fetch cart:', error);
    }
  };

  const fetchOrders = async () => {
    try {
      const response = await api.get('/orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    }
  };

  const login = async (email, password, type) => {
    setLoading(true);
    try {
      let endpoint, userKey;
      switch (type) {
        case 'customer':
          endpoint = '/customers/login';
          userKey = 'customer';
          break;
        case 'restaurant_owner':
          endpoint = '/restaurant-owners/login';
          userKey = 'restaurant_owner';
          break;
        case 'admin':
          endpoint = '/admin/login';
          userKey = 'admin';
          break;
        default:
          throw new Error('Invalid user type');
      }

      const response = await api.post(endpoint, { email, password });
      const { access_token, [userKey]: userData } = response.data;

      setToken(access_token);
      setUser(userData);
      setUserType(type);
      localStorage.setItem('token', access_token);
      localStorage.setItem('userType', type);

      setCurrentView(type === 'admin' ? 'admin-dashboard' : 'home');
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.detail || 'Login failed' 
      };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setUserType(null);
    localStorage.removeItem('token');
    localStorage.removeItem('userType');
    setCurrentView('home');
  };

  const addToCart = async (menuItemId, restaurantId, quantity = 1) => {
    try {
      await api.post('/cart/add', {
        menu_item_id: menuItemId,
        restaurant_id: restaurantId,
        quantity
      });
      fetchCart();
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.detail || 'Failed to add to cart' 
      };
    }
  };

  const placeOrder = async (orderData) => {
    try {
      const response = await api.post('/orders', orderData);
      fetchOrders();
      fetchCart();
      return { success: true, orderId: response.data.order_id };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.detail || 'Failed to place order' 
      };
    }
  };

  const authContextValue = {
    user,
    userType,
    token,
    login,
    logout,
    loading
  };

  return (
    <AuthContext.Provider value={authContextValue}>
      <div className="App">
        <Header 
          currentView={currentView} 
          setCurrentView={setCurrentView}
          cartItemsCount={cart.items?.length || 0}
        />
        
        <main className="main-content">
          {loading && <div className="loading">Loading...</div>}
          
          {currentView === 'home' && (
            <HomeView 
              menuItems={menuItems}
              restaurants={restaurants}
              categories={categories}
              onAddToCart={addToCart}
              setCurrentView={setCurrentView}
            />
          )}

          {currentView === 'login' && (
            <LoginView onLogin={login} />
          )}

          {currentView === 'register' && (
            <RegisterView />
          )}

          {currentView === 'menu' && (
            <MenuView 
              menuItems={menuItems}
              categories={categories}
              onAddToCart={addToCart}
            />
          )}

          {currentView === 'cart' && (
            <CartView 
              cart={cart}
              onUpdateCart={fetchCart}
              onPlaceOrder={placeOrder}
              setCurrentView={setCurrentView}
            />
          )}

          {currentView === 'orders' && (
            <OrdersView orders={orders} />
          )}

          {currentView === 'profile' && (
            <ProfileView user={user} userType={userType} />
          )}

          {currentView === 'admin-dashboard' && userType === 'admin' && (
            <AdminDashboard />
          )}

          {currentView === 'restaurant-owner-dashboard' && userType === 'restaurant_owner' && (
            <RestaurantOwnerDashboard />
          )}
        </main>

        <Footer />
      </div>
    </AuthContext.Provider>
  );
}

// Header Component
function Header({ currentView, setCurrentView, cartItemsCount }) {
  const { user, userType, logout } = useContext(AuthContext);

  return (
    <header className="header">
      <div className="container">
        <div className="logo" onClick={() => setCurrentView('home')}>
          🍕 FoodExpress
        </div>
        
        <nav className="nav">
          {!user ? (
            <>
              <button onClick={() => setCurrentView('home')}>Home</button>
              <button onClick={() => setCurrentView('menu')}>Menu</button>
              <button onClick={() => setCurrentView('login')}>Login</button>
              <button onClick={() => setCurrentView('register')}>Register</button>
            </>
          ) : (
            <>
              <button onClick={() => setCurrentView('home')}>Home</button>
              <button onClick={() => setCurrentView('menu')}>Menu</button>
              
              {userType === 'customer' && (
                <>
                  <button onClick={() => setCurrentView('cart')}>
                    Cart ({cartItemsCount})
                  </button>
                  <button onClick={() => setCurrentView('orders')}>Orders</button>
                </>
              )}

              {userType === 'restaurant_owner' && (
                <button onClick={() => setCurrentView('restaurant-owner-dashboard')}>
                  Dashboard
                </button>
              )}

              {userType === 'admin' && (
                <button onClick={() => setCurrentView('admin-dashboard')}>
                  Admin
                </button>
              )}

              <button onClick={() => setCurrentView('profile')}>Profile</button>
              <button onClick={logout}>Logout</button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

// Home View Component
function HomeView({ menuItems, restaurants, categories, onAddToCart, setCurrentView }) {
  const featuredItems = menuItems.slice(0, 6);
  const popularRestaurants = restaurants.slice(0, 4);

  return (
    <div className="home-view">
      <section className="hero">
        <div className="hero-content">
          <h1>Delicious Food Delivered to You</h1>
          <p>Order from your favorite restaurants with fast delivery</p>
          <button 
            className="cta-button"
            onClick={() => setCurrentView('menu')}
          >
            Order Now
          </button>
        </div>
      </section>

      <section className="featured-section">
        <h2>Featured Items</h2>
        <div className="items-grid">
          {featuredItems.map(item => (
            <MenuItemCard 
              key={item.id} 
              item={item} 
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </section>

      <section className="restaurants-section">
        <h2>Popular Restaurants</h2>
        <div className="restaurants-grid">
          {popularRestaurants.map(restaurant => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      </section>

      <section className="categories-section">
        <h2>Categories</h2>
        <div className="categories-grid">
          {categories.map(category => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>
    </div>
  );
}

// Menu Item Card Component
function MenuItemCard({ item, onAddToCart }) {
  const { user } = useContext(AuthContext);
  const [adding, setAdding] = useState(false);

  const handleAddToCart = async () => {
    if (!user) {
      alert('Please login to add items to cart');
      return;
    }

    setAdding(true);
    const result = await onAddToCart(item.id, item.restaurant_id || 'default', 1);
    if (result.success) {
      alert('Added to cart!');
    } else {
      alert(result.error);
    }
    setAdding(false);
  };

  return (
    <div className="menu-item-card">
      <img src={item.image_url} alt={item.name} />
      <div className="item-info">
        <h3>{item.name}</h3>
        <p className="description">{item.description}</p>
        <div className="price">${item.price}</div>
        {item.original_price && (
          <div className="original-price">${item.original_price}</div>
        )}
        <div className="rating">
          ⭐ {item.rating} ({item.review_count})
        </div>
        <button 
          onClick={handleAddToCart}
          disabled={adding}
          className="add-to-cart-btn"
        >
          {adding ? 'Adding...' : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
}

// Restaurant Card Component
function RestaurantCard({ restaurant }) {
  return (
    <div className="restaurant-card">
      <img src={restaurant.logo_url} alt={restaurant.name} />
      <div className="restaurant-info">
        <h3>{restaurant.name}</h3>
        <p>{restaurant.cuisine_type}</p>
        <div className="rating">⭐ {restaurant.rating}</div>
        <div className="delivery-time">🕒 {restaurant.delivery_time}</div>
        <div className="delivery-fee">${restaurant.delivery_fee} delivery</div>
      </div>
    </div>
  );
}

// Category Card Component
function CategoryCard({ category }) {
  return (
    <div className="category-card">
      <img src={category.image_url} alt={category.name} />
      <div className="category-info">
        <h3>{category.name}</h3>
        <p>{category.description}</p>
        <span className="item-count">{category.item_count} items</span>
      </div>
    </div>
  );
}

// Login View Component
function LoginView({ onLogin }) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    userType: 'customer'
  });
  const [loggingIn, setLoggingIn] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    
    const result = await onLogin(formData.email, formData.password, formData.userType);
    if (!result.success) {
      alert(result.error);
    }
    
    setLoggingIn(false);
  };

  return (
    <div className="auth-view">
      <div className="auth-form">
        <h2>Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>User Type:</label>
            <select 
              value={formData.userType}
              onChange={(e) => setFormData({...formData, userType: e.target.value})}
            >
              <option value="customer">Customer</option>
              <option value="restaurant_owner">Restaurant Owner</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="form-group">
            <label>Email:</label>
            <input 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Password:</label>
            <input 
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
              required
            />
          </div>

          <button type="submit" disabled={loggingIn}>
            {loggingIn ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

// Register View Component
function RegisterView() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    userType: 'customer'
  });
  const [registering, setRegistering] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      alert('Passwords do not match');
      return;
    }

    setRegistering(true);
    try {
      let endpoint, data;
      if (formData.userType === 'customer') {
        endpoint = '/customers/register';
        data = {
          email: formData.email,
          password: formData.password,
          first_name: formData.firstName,
          last_name: formData.lastName,
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          zip_code: formData.zipCode
        };
      } else if (formData.userType === 'restaurant_owner') {
        endpoint = '/restaurant-owners/register';
        data = {
          email: formData.email,
          password: formData.password,
          restaurant_name: formData.restaurantName,
          contact_name: `${formData.firstName} ${formData.lastName}`,
          phone: formData.phone,
          address: formData.address,
          business_license: formData.businessLicense
        };
      }

      await api.post(endpoint, data);
      alert('Registration successful! Please login.');
    } catch (error) {
      alert(error.response?.data?.detail || 'Registration failed');
    }
    setRegistering(false);
  };

  return (
    <div className="auth-view">
      <div className="auth-form">
        <h2>Register</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>User Type:</label>
            <select 
              value={formData.userType}
              onChange={(e) => setFormData({...formData, userType: e.target.value})}
            >
              <option value="customer">Customer</option>
              <option value="restaurant_owner">Restaurant Owner</option>
            </select>
          </div>

          <div className="form-group">
            <label>Email:</label>
            <input 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Password:</label>
            <input 
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Confirm Password:</label>
            <input 
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>First Name:</label>
            <input 
              type="text"
              value={formData.firstName}
              onChange={(e) => setFormData({...formData, firstName: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Last Name:</label>
            <input 
              type="text"
              value={formData.lastName}
              onChange={(e) => setFormData({...formData, lastName: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Phone:</label>
            <input 
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({...formData, phone: e.target.value})}
              required
            />
          </div>

          <div className="form-group">
            <label>Address:</label>
            <input 
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({...formData, address: e.target.value})}
              required
            />
          </div>

          {formData.userType === 'restaurant_owner' && (
            <div className="form-group">
              <label>Business License:</label>
              <input 
                type="text"
                value={formData.businessLicense}
                onChange={(e) => setFormData({...formData, businessLicense: e.target.value})}
                required
              />
            </div>
          )}

          <button type="submit" disabled={registering}>
            {registering ? 'Registering...' : 'Register'}
          </button>
        </form>
      </div>
    </div>
  );
}

// Menu View Component
function MenuView({ menuItems, categories, onAddToCart }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="menu-view">
      <div className="menu-filters">
        <input 
          type="text"
          placeholder="Search menu items..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        
        <select 
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="category-filter"
        >
          <option value="all">All Categories</option>
          {categories.map(category => (
            <option key={category.id} value={category.name}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div className="items-grid">
        {filteredItems.map(item => (
          <MenuItemCard 
            key={item.id} 
            item={item} 
            onAddToCart={onAddToCart}
          />
        ))}
      </div>
    </div>
  );
}

// Cart View Component
function CartView({ cart, onUpdateCart, onPlaceOrder, setCurrentView }) {
  const [placingOrder, setPlacingOrder] = useState(false);

  const removeFromCart = async (menuItemId) => {
    try {
      await api.delete(`/cart/item/${menuItemId}`);
      onUpdateCart();
    } catch (error) {
      alert('Failed to remove item from cart');
    }
  };

  const handlePlaceOrder = async () => {
    if (!cart.restaurant_id) {
      alert('Please add items to cart first');
      return;
    }

    setPlacingOrder(true);
    const orderData = {
      restaurant_id: cart.restaurant_id,
      order_type: 'delivery',
      delivery_address: '123 Main St', // In real app, get from user profile
      payment_method: 'card'
    };

    const result = await onPlaceOrder(orderData);
    if (result.success) {
      alert(`Order placed successfully! Order ID: ${result.orderId}`);
      setCurrentView('orders');
    } else {
      alert(result.error);
    }
    setPlacingOrder(false);
  };

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="cart-view">
        <h2>Your Cart</h2>
        <p>Your cart is empty</p>
        <button onClick={() => setCurrentView('menu')}>
          Browse Menu
        </button>
      </div>
    );
  }

  return (
    <div className="cart-view">
      <h2>Your Cart</h2>
      
      <div className="cart-items">
        {cart.items.map((item, index) => (
          <div key={index} className="cart-item">
            <div className="item-details">
              <h4>{item.menu_item?.name || 'Item'}</h4>
              <p>Quantity: {item.quantity}</p>
              <p>Price: ${item.price}</p>
              <p>Subtotal: ${(item.quantity * item.price).toFixed(2)}</p>
            </div>
            <button 
              onClick={() => removeFromCart(item.menu_item_id)}
              className="remove-btn"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="cart-total">
        <h3>Total: ${cart.total?.toFixed(2)}</h3>
      </div>

      <button 
        onClick={handlePlaceOrder}
        disabled={placingOrder}
        className="place-order-btn"
      >
        {placingOrder ? 'Placing Order...' : 'Place Order'}
      </button>
    </div>
  );
}

// Orders View Component
function OrdersView({ orders }) {
  if (orders.length === 0) {
    return (
      <div className="orders-view">
        <h2>Your Orders</h2>
        <p>No orders found</p>
      </div>
    );
  }

  return (
    <div className="orders-view">
      <h2>Your Orders</h2>
      
      <div className="orders-list">
        {orders.map(order => (
          <div key={order.id} className="order-card">
            <div className="order-header">
              <h3>Order #{order.id.slice(0, 8)}</h3>
              <span className={`status ${order.status}`}>
                {order.status}
              </span>
            </div>
            
            <div className="order-details">
              <p><strong>Restaurant:</strong> {order.restaurant_name}</p>
              <p><strong>Total:</strong> ${order.total_amount}</p>
              <p><strong>Order Type:</strong> {order.order_type}</p>
              <p><strong>Placed:</strong> {new Date(order.created_at).toLocaleDateString()}</p>
            </div>

            <div className="order-items">
              <h4>Items:</h4>
              {order.items.map((item, index) => (
                <div key={index} className="order-item">
                  <span>{item.quantity}x {item.menu_item_id}</span>
                  <span>${(item.quantity * item.price).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Profile View Component
function ProfileView({ user, userType }) {
  if (!user) return <div>Loading...</div>;

  return (
    <div className="profile-view">
      <h2>Profile</h2>
      
      <div className="profile-info">
        <div className="info-group">
          <label>Email:</label>
          <span>{user.email}</span>
        </div>

        {userType === 'customer' && (
          <>
            <div className="info-group">
              <label>Name:</label>
              <span>{user.first_name} {user.last_name}</span>
            </div>
            <div className="info-group">
              <label>Phone:</label>
              <span>{user.phone}</span>
            </div>
            <div className="info-group">
              <label>Address:</label>
              <span>{user.address}, {user.city}, {user.state} {user.zip_code}</span>
            </div>
          </>
        )}

        {userType === 'restaurant_owner' && (
          <>
            <div className="info-group">
              <label>Restaurant:</label>
              <span>{user.restaurant_name}</span>
            </div>
            <div className="info-group">
              <label>Contact:</label>
              <span>{user.contact_name}</span>
            </div>
            <div className="info-group">
              <label>Status:</label>
              <span>{user.is_approved ? 'Approved' : 'Pending Approval'}</span>
            </div>
          </>
        )}

        {userType === 'admin' && (
          <>
            <div className="info-group">
              <label>Username:</label>
              <span>{user.username}</span>
            </div>
            <div className="info-group">
              <label>Role:</label>
              <span>{user.is_super_admin ? 'Super Admin' : 'Admin'}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Admin Dashboard Component
function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [pendingOwners, setPendingOwners] = useState([]);

  useEffect(() => {
    fetchStats();
    fetchPendingOwners();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await api.get('/admin/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchPendingOwners = async () => {
    try {
      const response = await api.get('/admin/restaurant-owners/pending');
      setPendingOwners(response.data);
    } catch (error) {
      console.error('Failed to fetch pending owners:', error);
    }
  };

  const approveOwner = async (ownerId) => {
    try {
      await api.put(`/admin/restaurant-owners/${ownerId}/approve`);
      fetchPendingOwners();
      fetchStats();
    } catch (error) {
      alert('Failed to approve owner');
    }
  };

  if (!stats) return <div>Loading admin dashboard...</div>;

  return (
    <div className="admin-dashboard">
      <h2>Admin Dashboard</h2>
      
      <div className="stats-grid">
        <div className="stat-card">
          <h3>Total Customers</h3>
          <p>{stats.total_customers}</p>
        </div>
        <div className="stat-card">
          <h3>Total Orders</h3>
          <p>{stats.total_orders}</p>
        </div>
        <div className="stat-card">
          <h3>Pending Owners</h3>
          <p>{stats.pending_restaurant_owners}</p>
        </div>
        <div className="stat-card">
          <h3>Total Revenue</h3>
          <p>${stats.total_revenue}</p>
        </div>
      </div>

      <div className="pending-owners">
        <h3>Pending Restaurant Owner Approvals</h3>
        {pendingOwners.length === 0 ? (
          <p>No pending approvals</p>
        ) : (
          <div className="owners-list">
            {pendingOwners.map(owner => (
              <div key={owner.id} className="owner-card">
                <div className="owner-info">
                  <h4>{owner.restaurant_name}</h4>
                  <p>Contact: {owner.contact_name}</p>
                  <p>Email: {owner.email}</p>
                  <p>Phone: {owner.phone}</p>
                </div>
                <button 
                  onClick={() => approveOwner(owner.id)}
                  className="approve-btn"
                >
                  Approve
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Restaurant Owner Dashboard Component
function RestaurantOwnerDashboard() {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await api.get('/restaurant-owners/orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await api.put(`/restaurant-owners/orders/${orderId}/status?status=${status}`);
      fetchOrders();
    } catch (error) {
      alert('Failed to update order status');
    }
  };

  return (
    <div className="restaurant-owner-dashboard">
      <h2>Restaurant Owner Dashboard</h2>
      
      <div className="orders-section">
        <h3>Recent Orders</h3>
        {orders.length === 0 ? (
          <p>No orders found</p>
        ) : (
          <div className="orders-list">
            {orders.map(order => (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <h4>Order #{order.id.slice(0, 8)}</h4>
                  <span className={`status ${order.status}`}>
                    {order.status}
                  </span>
                </div>
                
                <div className="order-details">
                  <p><strong>Customer:</strong> {order.customer_name}</p>
                  <p><strong>Total:</strong> ${order.total_amount}</p>
                  <p><strong>Items:</strong> {order.items.length}</p>
                </div>

                <div className="order-actions">
                  <select 
                    value={order.status}
                    onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="preparing">Preparing</option>
                    <option value="ready">Ready</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Footer Component
function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <p>&copy; 2024 FoodExpress. All rights reserved.</p>
        <p>Delicious food delivered fast</p>
      </div>
    </footer>
  );
}

export default App;