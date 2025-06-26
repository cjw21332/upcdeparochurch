import React, { useState, useMemo, useEffect } from 'react';
import { Search, Filter, Download, LogOut, Eye, EyeOff, X, Calendar, Users, Mail, Phone, ArrowLeft, Loader2, RefreshCw, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import PasswordModal from './PasswordModal';
import { apiService } from '../services/api';

interface FormSubmission {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  guestStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  date: string;
  infoRequested: string[];
  prayerRequest: string;
  submittedAt?: string;
}

interface Stats {
  totalSubmissions: number;
  firstTimeGuests: number;
  regularAttenders: number;
  prayerRequests: number;
}

const AdminDashboard: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [guestStatusFilter, setGuestStatusFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');
  const [interestFilters, setInterestFilters] = useState<string[]>([]);
  const [expandedPrayer, setExpandedPrayer] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Data states
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalSubmissions: 0,
    firstTimeGuests: 0,
    regularAttenders: 0,
    prayerRequests: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Check backend connection on mount
  useEffect(() => {
    if (isAuthenticated) {
      checkBackendConnection();
    }
  }, [isAuthenticated]);

  // Fetch data when component mounts or filters change
  useEffect(() => {
    if (isAuthenticated && connectionStatus === 'connected') {
      fetchSubmissions();
      fetchStats();
    }
  }, [isAuthenticated, connectionStatus, currentPage, searchTerm, guestStatusFilter, dateFrom, dateTo, sortBy, interestFilters]);

  const checkBackendConnection = async () => {
    setConnectionStatus('checking');
    setError(null);
    
    try {
      console.log('🔍 Checking backend connection...');
      const response = await apiService.healthCheck();
      
      console.log('🏥 Health check response:', response);
      
      if (response.status === 'success') {
        // Check if database is actually connected
        if (response.database_status === 'connected' && response.mongodb_connected === true) {
          setConnectionStatus('connected');
          setError(null);
          console.log('✅ Backend and database connection successful');
        } else {
          setConnectionStatus('disconnected');
          setError(`Database connection failed: ${response.database_status}`);
          console.error('❌ Database connection failed:', response.database_status);
        }
      } else {
        setConnectionStatus('disconnected');
        setError(response.message || 'Backend server is not responding properly');
        console.error('❌ Backend health check failed:', response.message);
      }
    } catch (err) {
      setConnectionStatus('disconnected');
      setError('Cannot connect to backend server');
      console.error('❌ Backend connection failed:', err);
    }
    
    setLastRefresh(new Date());
  };

  const fetchSubmissions = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        guestStatus: guestStatusFilter !== 'All' ? guestStatusFilter : '',
        dateFrom: dateFrom,
        dateTo: dateTo,
      };

      console.log('📋 Fetching submissions with params:', params);
      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        let fetchedSubmissions = response.data;
        
        // Apply interest filter on frontend (since backend doesn't handle this yet)
        if (interestFilters.length > 0) {
          fetchedSubmissions = fetchedSubmissions.filter((submission: FormSubmission) =>
            interestFilters.some(filter => submission.infoRequested.includes(filter))
          );
        }

        // Apply sorting
        fetchedSubmissions.sort((a: FormSubmission, b: FormSubmission) => {
          switch (sortBy) {
            case 'name-asc':
              return a.name.localeCompare(b.name);
            case 'name-desc':
              return b.name.localeCompare(a.name);
            case 'date-asc':
              return new Date(a.date).getTime() - new Date(b.date).getTime();
            case 'date-desc':
              return new Date(b.date).getTime() - new Date(a.date).getTime();
            default:
              return 0;
          }
        });

        setSubmissions(fetchedSubmissions);
        
        if (response.pagination) {
          setTotalPages(response.pagination.pages);
          setTotalSubmissions(response.pagination.total);
        }

        console.log(`✅ Fetched ${fetchedSubmissions.length} submissions successfully`);
        setError(null);
      } else {
        const errorMessage = response.message || 'Failed to fetch submissions';
        setError(errorMessage);
        setSubmissions([]);
        console.error('❌ Failed to fetch submissions:', errorMessage);
        
        // If it's a database connection error, update connection status
        if (errorMessage.includes('Database connection unavailable')) {
          setConnectionStatus('disconnected');
        }
      }
    } catch (err) {
      const errorMessage = 'Failed to connect to server. Please check your internet connection.';
      setError(errorMessage);
      setSubmissions([]);
      setConnectionStatus('disconnected');
      console.error('❌ Error fetching submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      console.log('📊 Fetching stats...');
      const response = await apiService.getStats();
      
      if (response.status === 'success' && response.data) {
        setStats(response.data);
        console.log('✅ Stats fetched successfully:', response.data);
      } else {
        console.error('❌ Failed to fetch stats:', response.message);
        // If it's a database connection error, update connection status
        if (response.message?.includes('Database connection unavailable')) {
          setConnectionStatus('disconnected');
        }
      }
    } catch (err) {
      console.error('❌ Error fetching stats:', err);
      setConnectionStatus('disconnected');
    }
  };

  const handleRefresh = () => {
    console.log('🔄 Refreshing data...');
    setError(null);
    checkBackendConnection();
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  const handleBackToForm = () => {
    window.location.href = '/';
  };

  const handleInterestFilter = (interest: string) => {
    setInterestFilters(prev => 
      prev.includes(interest) 
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
    setCurrentPage(1); // Reset to first page when filter changes
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Phone', 'Email', 'Guest Status', 'Birthdate', 'Date of Visit', 'Info Requested', 'Address', 'Prayer Request'];
    const csvContent = [
      headers.join(','),
      ...submissions.map(item => [
        `"${item.name}"`,
        item.phone,
        item.email,
        `"${item.guestStatus}"`,
        item.birthdate,
        item.date,
        `"${item.infoRequested.join('; ')}"`,
        `"${item.address}"`,
        `"${item.prayerRequest}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `upc-deparo-submissions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric'
    });
  };

  const getInterestPillColor = (interest: string) => {
    const colors = {
      'Becoming a Christian': 'bg-blue-100 text-blue-800',
      'Volunteer': 'bg-green-100 text-green-800',
      'Small Group': 'bg-purple-100 text-purple-800',
      'Baptism & Counseling': 'bg-orange-100 text-orange-800'
    };
    return colors[interest as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getConnectionStatusIcon = () => {
    switch (connectionStatus) {
      case 'connected':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'disconnected':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Loader2 className="w-4 h-4 text-yellow-600 animate-spin" />;
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'Connected';
      case 'disconnected':
        return 'Disconnected';
      default:
        return 'Checking...';
    }
  };

  const getConnectionStatusColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'bg-green-100 text-green-800';
      case 'disconnected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <img 
                src="/images/logo1.png" 
                alt="UPC Deparo Church Logo" 
                className="h-12 w-12 object-contain"
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                <div className="flex items-center gap-4">
                  <p className="text-sm text-gray-600">View Submitted Form Data</p>
                  <div className={`flex items-center gap-2 text-xs px-3 py-1 rounded-full ${getConnectionStatusColor()}`}>
                    {getConnectionStatusIcon()}
                    <span>{getConnectionStatusText()}</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    Last refresh: {lastRefresh.toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleRefresh}
                disabled={loading || connectionStatus === 'checking'}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw size={16} className={loading || connectionStatus === 'checking' ? 'animate-spin' : ''} />
                Refresh
              </button>
              <button
                onClick={handleBackToForm}
                className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                <ArrowLeft size={16} />
                Back to Form
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Connection Error Message */}
      {connectionStatus === 'disconnected' && (
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800 font-medium">Backend Connection Error</p>
            </div>
            <p className="text-red-700 mt-1">
              {error || 'Cannot connect to the backend server. Please check if the backend is deployed and running properly.'}
            </p>
            <button
              onClick={handleRefresh}
              className="mt-2 px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && connectionStatus === 'connected' && (
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <X className="w-5 h-5 text-red-600" />
              <p className="text-red-800 font-medium">Error</p>
            </div>
            <p className="text-red-700 mt-1">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-2 px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      {connectionStatus === 'connected' && (
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-100 rounded-lg">
                  <Users className="w-5 h-5 text-teal-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Submissions</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : stats.totalSubmissions}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">First Time Guests</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : stats.firstTimeGuests}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Users className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Regular Attenders</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : stats.regularAttenders}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Mail className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Prayer Requests</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : stats.prayerRequests}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Filter Section */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Filters & Search</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search name, email, phone, address..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>

              {/* Guest Status Filter */}
              <select
                value={guestStatusFilter}
                onChange={(e) => {
                  setGuestStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="All">All Guest Status</option>
                <option value="1st Time Guest">1st Time Guest</option>
                <option value="Regular Attender">Regular Attender</option>
              </select>

              {/* Date From */}
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  placeholder="From Date"
                />
              </div>

              {/* Date To */}
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  placeholder="To Date"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="date-desc">Newest First</option>
                <option value="date-asc">Oldest First</option>
                <option value="name-asc">Name A-Z</option>
                <option value="name-desc">Name Z-A</option>
              </select>

              {/* Export Button */}
              <button
                onClick={exportToCSV}
                disabled={submissions.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={16} />
                Export CSV ({submissions.length} records)
              </button>
            </div>

            {/* Interest Filters */}
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-700 mb-2">Filter by Information Requested:</p>
              <div className="flex flex-wrap gap-2">
                {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map(interest => (
                  <button
                    key={interest}
                    onClick={() => handleInterestFilter(interest)}
                    className={`px-3 py-1 rounded-full text-sm transition-colors duration-200 ${
                      interestFilters.includes(interest)
                        ? 'bg-teal-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
                <span className="ml-2 text-gray-600">Loading submissions...</span>
              </div>
            )}

            {!loading && submissions.length === 0 && !error && connectionStatus === 'connected' && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg">No submissions found</p>
                  <p className="text-gray-500 text-sm">Try adjusting your filters or check back later</p>
                </div>
              </div>
            )}

            {!loading && submissions.length > 0 && connectionStatus === 'connected' && (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Guest Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Visit Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {submissions.map((item, index) => (
                      <tr key={item.id} className={`hover:bg-gray-50 transition-colors duration-150 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-25'}`}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{item.name}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            <div className="flex items-center gap-1 mb-1">
                              <Phone className="w-3 h-3 text-gray-400" />
                              <span>{item.phone}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-gray-400" />
                              <span className="text-xs">{item.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            item.guestStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {item.guestStatus}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.birthdate}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(item.date)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {item.infoRequested.map(interest => (
                              <span
                                key={interest}
                                className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getInterestPillColor(interest)}`}
                              >
                                {interest}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900 max-w-xs">
                          <div className="truncate" title={item.address}>
                            {item.address}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900 max-w-xs">
                          {item.prayerRequest ? (
                            <div>
                              <div className={`${expandedPrayer === item.id ? '' : 'truncate'}`}>
                                {item.prayerRequest}
                              </div>
                              {item.prayerRequest.length > 50 && (
                                <button
                                  onClick={() => setExpandedPrayer(expandedPrayer === item.id ? null : item.id)}
                                  className="text-teal-600 hover:text-teal-800 text-xs mt-1 flex items-center gap-1"
                                >
                                  {expandedPrayer === item.id ? (
                                    <>
                                      <EyeOff className="w-3 h-3" />
                                      Show less
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3 h-3" />
                                      Read more
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400 italic">No prayer request</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {!loading && totalPages > 1 && connectionStatus === 'connected' && (
              <div className="bg-white px-4 py-3 border-t border-gray-200 sm:px-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
                        <span className="font-medium">
                          {Math.min(currentPage * itemsPerPage, totalSubmissions)}
                        </span>{' '}
                        of <span className="font-medium">{totalSubmissions}</span> results
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                        <button
                          onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Previous
                        </button>
                        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                          let page;
                          if (totalPages <= 5) {
                            page = i + 1;
                          } else if (currentPage <= 3) {
                            page = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            page = totalPages - 4 + i;
                          } else {
                            page = currentPage - 2 + i;
                          }
                          
                          return (
                            <button
                              key={page}
                              onClick={() => setCurrentPage(page)}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                                page === currentPage
                                  ? 'z-10 bg-teal-50 border-teal-500 text-teal-600'
                                  : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          );
                        })}
                        <button
                          onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;