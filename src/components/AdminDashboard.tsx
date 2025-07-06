import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Download, LogOut, Eye, EyeOff, Calendar, Users, Mail, Phone, ArrowLeft, Loader2, RefreshCw, AlertCircle, Plus, Edit, Trash2, X, Menu } from 'lucide-react';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';
import PrayerRequestModal from './PrayerRequestModal';
import { apiService } from '../services/api';

interface FormSubmission {
  id: string;
  name: string;
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  phone: string;
  email: string;
  address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  dateOfBaptism?: string;
  dateOfSubmission: string;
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
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('newest-first');
  const [interestFilters, setInterestFilters] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Mobile states
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Data states
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<FormSubmission[]>([]);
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
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [deletedCount, setDeletedCount] = useState(1);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);

  // Prayer Request Modal states
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState('');
  const [selectedUserName, setSelectedUserName] = useState('');

  // Helper function to convert date string to Date object for comparison
  const parseDate = (dateString: string): Date | null => {
    if (!dateString) return null;
    
    // Handle MM/DD/YYYY format
    if (dateString.includes('/')) {
      const [month, day, year] = dateString.split('/');
      return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }
    
    // Handle ISO format or other formats
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? null : date;
  };

  // Helper function to check if a date is within the specified range
  const isDateInRange = (submissionDate: string, fromDate: string, toDate: string): boolean => {
    const subDate = parseDate(submissionDate);
    if (!subDate) return false;

    const fromDateObj = fromDate ? parseDate(fromDate) : null;
    const toDateObj = toDate ? parseDate(toDate) : null;

    // If no date filters are set, show all
    if (!fromDateObj && !toDateObj) return true;

    // If only "from" date is set, show from that date onwards
    if (fromDateObj && !toDateObj) {
      return subDate >= fromDateObj;
    }

    // If only "to" date is set, show up to that date
    if (!fromDateObj && toDateObj) {
      return subDate <= toDateObj;
    }

    // If both dates are set, show within the range (inclusive)
    if (fromDateObj && toDateObj) {
      return subDate >= fromDateObj && subDate <= toDateObj;
    }

    return true;
  };

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch ALL submissions first (without date filtering on backend)
      const params = {
        page: 1,
        limit: 1000, // Get all submissions
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter !== 'All' ? attendeesStatusFilter : '',
        // Remove date filtering from backend call
      };

      console.log('📋 Fetching all submissions for client-side filtering:', params);
      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        let fetchedSubmissions = response.data;
        
        fetchedSubmissions = fetchedSubmissions.map((submission: any) => ({
          ...submission,
          infoRequested: Array.isArray(submission.infoRequested) ? submission.infoRequested : [],
          dateOfBaptism: submission.dateOfBaptism || '',
          attendeesStatus: submission.attendeesStatus || submission.guestStatus || '1st Time Guest',
          dateOfSubmission: submission.dateOfSubmission || submission.date || ''
        }));
        
        // Apply interest filters
        if (interestFilters.length > 0) {
          fetchedSubmissions = fetchedSubmissions.filter((submission: FormSubmission) =>
            interestFilters.some(filter => submission.infoRequested && submission.infoRequested.includes(filter))
          );
        }

        // Apply date range filtering on client side
        if (dateFrom || dateTo) {
          fetchedSubmissions = fetchedSubmissions.filter((submission: FormSubmission) =>
            isDateInRange(submission.dateOfSubmission, dateFrom, dateTo)
          );
          console.log(`📅 Date filtering applied: ${dateFrom} to ${dateTo}, ${fetchedSubmissions.length} submissions match`);
        }

        // Sort submissions
        fetchedSubmissions.sort((a: FormSubmission, b: FormSubmission) => {
          switch (sortBy) {
            case 'name-asc': {
              return a.name.localeCompare(b.name);
            }
            case 'name-desc': {
              return b.name.localeCompare(a.name);
            }
            case 'oldest-first': {
              const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
              const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
              return timeA - timeB;
            }
            case 'newest-first':
            default: {
              const timeA2 = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
              const timeB2 = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
              return timeB2 - timeA2;
            }
          }
        });

        // Store all submissions and filtered submissions
        setSubmissions(fetchedSubmissions);
        
        // Apply pagination to filtered results
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const paginatedSubmissions = fetchedSubmissions.slice(startIndex, endIndex);
        
        setFilteredSubmissions(paginatedSubmissions);
        setTotalSubmissions(fetchedSubmissions.length);
        setTotalPages(Math.ceil(fetchedSubmissions.length / itemsPerPage));

        console.log(`✅ Fetched and filtered ${fetchedSubmissions.length} submissions successfully`);
        console.log(`📄 Showing page ${currentPage}: ${paginatedSubmissions.length} submissions`);
        setError(null);
      } else {
        const errorMessage = response.message || 'Failed to fetch submissions';
        setError(errorMessage);
        setSubmissions([]);
        setFilteredSubmissions([]);
        console.error('❌ Failed to fetch submissions:', errorMessage);
      }
    } catch (err) {
      const errorMessage = 'Failed to connect to server. Please check your internet connection.';
      setError(errorMessage);
      setSubmissions([]);
      setFilteredSubmissions([]);
      console.error('❌ Error fetching submissions:', err);
    } finally {
      setLoading(false);
      setLastRefresh(new Date());
    }
  }, [currentPage, searchTerm, attendeesStatusFilter, dateFrom, dateTo, sortBy, interestFilters, itemsPerPage]);

  const fetchStats = useCallback(async () => {
    try {
      console.log('📊 Fetching stats...');
      const response = await apiService.getStats();
      
      if (response.status === 'success' && response.data) {
        setStats(response.data);
        console.log('✅ Stats fetched successfully:', response.data);
      } else {
        console.error('❌ Failed to fetch stats:', response.message);
      }
    } catch (err) {
      console.error('❌ Error fetching stats:', err);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchSubmissions();
      fetchStats();
      
      const interval = setInterval(() => {
        fetchSubmissions();
        fetchStats();
      }, 600000);

      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchSubmissions, fetchStats]);

  useEffect(() => {
    if (isAuthenticated) {
      const debounceTimer = setTimeout(() => {
        setCurrentPage(1); // Reset to first page when filters change
        fetchSubmissions();
      }, 300);

      return () => clearTimeout(debounceTimer);
    }
  }, [searchTerm, attendeesStatusFilter, dateFrom, dateTo, sortBy, interestFilters, isAuthenticated]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, attendeesStatusFilter, dateFrom, dateTo, sortBy, interestFilters]);

  const handleRefresh = () => {
    console.log('🔄 Refreshing data...');
    setError(null);
    fetchSubmissions();
    fetchStats();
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
    setCurrentPage(1);
  };

  const handleAddSuccess = () => {
    setShowAddModal(false);
    setSuccessType('add');
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setEditingSubmission(null);
    setSuccessType('edit');
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handleDeleteSuccess = (count: number = 1) => {
    setShowDeleteModal(false);
    setSuccessType('delete');
    setDeletedCount(count);
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handleEdit = (submission: FormSubmission) => {
    setEditingSubmission(submission);
    setShowEditModal(true);
  };

  const handlePrayerRequestClick = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest(prayerRequest);
    setSelectedUserName(userName);
    setShowPrayerModal(true);
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Phone', 'Email', 'Attendees Status', 'Birthdate', 'Date of Baptism', 'Date of Submission', 'Info Requested', 'Address', 'Prayer Request', 'Submitted At'];
    const csvContent = [
      headers.join(','),
      ...submissions.map(item => [
        `"${item.name}"`,
        item.phone,
        item.email,
        `"${item.attendeesStatus}"`,
        item.birthdate || '',
        item.dateOfBaptism || '',
        item.dateOfSubmission || '',
        `"${(item.infoRequested || []).join('; ')}"`,
        `"${item.address}"`,
        `"${item.prayerRequest}"`,
        item.submittedAt ? new Date(item.submittedAt).toLocaleString() : ''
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
    if (!dateString) return '-';
    
    if (dateString.includes('/')) {
      return dateString;
    }
    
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

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sticky Header - Improved Mobile */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4">
          <div className="flex items-center justify-between">
            {/* Mobile Menu Button */}
            <div className="flex items-center gap-2 sm:gap-4">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-1.5 sm:p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              >
                <Menu size={18} />
              </button>
              
              <div className="flex items-center gap-2 sm:gap-4">
                <img 
                  src="/images/logo1.png" 
                  alt="UPC Deparo Church Logo" 
                  className="h-6 w-6 sm:h-8 sm:w-8 lg:h-12 lg:w-12 object-contain"
                />
                <div className="hidden sm:block">
                  <h1 className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 lg:gap-4">
                    <p className="text-xs sm:text-sm text-gray-600">View Submitted Form Data</p>
                    <div className="text-xs text-gray-500">
                      Last refresh: {lastRefresh.toLocaleTimeString()} (Auto-refresh: 10 min)
                    </div>
                  </div>
                </div>
                <div className="sm:hidden">
                  <h1 className="text-sm font-bold text-gray-900">Admin</h1>
                  <p className="text-xs text-gray-600">Dashboard</p>
                </div>
              </div>
            </div>

            {/* Desktop Action Buttons */}
            <div className="hidden lg:flex items-center gap-3">
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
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

            {/* Mobile Action Buttons - Improved */}
            <div className="flex lg:hidden items-center gap-1 sm:gap-2">
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="p-1.5 sm:p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              </button>
              <button
                onClick={handleLogout}
                className="p-1.5 sm:p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 right-0 bg-white border-b border-gray-200 shadow-lg z-30">
            <div className="px-4 py-3 space-y-2">
              <button
                onClick={() => {
                  handleBackToForm();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-100 rounded-lg text-sm"
              >
                <ArrowLeft size={16} />
                Back to Form
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-red-600" />
              <p className="text-red-800 font-medium text-sm sm:text-base">Error</p>
            </div>
            <p className="text-red-700 mt-1 text-sm">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-2 px-3 py-1 bg-red-600 text-white rounded text-xs sm:text-sm hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Stats Cards - Improved Mobile */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4 mb-4 sm:mb-6">
          <div className="bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 lg:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
              <div className="p-1 sm:p-1.5 lg:p-2 bg-teal-100 rounded-lg">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-teal-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Total Submissions</p>
                <p className="text-sm sm:text-lg lg:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 animate-spin" /> : stats.totalSubmissions}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 lg:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
              <div className="p-1 sm:p-1.5 lg:p-2 bg-blue-100 rounded-lg">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">First Time Guests</p>
                <p className="text-sm sm:text-lg lg:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 animate-spin" /> : stats.firstTimeGuests}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 lg:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
              <div className="p-1 sm:p-1.5 lg:p-2 bg-green-100 rounded-lg">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Regular Attenders</p>
                <p className="text-sm sm:text-lg lg:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 animate-spin" /> : stats.regularAttenders}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 lg:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
              <div className="p-1 sm:p-1.5 lg:p-2 bg-green-100 rounded-lg">
                <Mail className="w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Prayer Requests</p>
                <p className="text-sm sm:text-lg lg:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 animate-spin" /> : stats.prayerRequests}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Section - Enhanced Date Range Labels */}
        <div className="bg-white rounded-lg sm:rounded-xl shadow-sm border border-gray-200 p-3 sm:p-4 lg:p-6 mb-4 sm:mb-6">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
              <h2 className="text-base sm:text-lg font-semibold text-gray-900">Filters & Search</h2>
            </div>
            <button
              onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              className="lg:hidden p-1.5 sm:p-2 text-gray-600 hover:text-gray-900"
            >
              {isMobileFiltersOpen ? <X size={18} /> : <Filter size={18} />}
            </button>
          </div>
          
          <div className={`space-y-3 sm:space-y-4 ${isMobileFiltersOpen ? 'block' : 'hidden lg:block'}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {/* Search */}
              <div className="relative sm:col-span-2 lg:col-span-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3 sm:w-4 sm:h-4" />
                <input
                  type="text"
                  placeholder="Search name, email, phone..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-8 sm:pl-10 pr-3 sm:pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-xs sm:text-sm"
                />
              </div>

              {/* Attendees Status Filter */}
              <select
                value={attendeesStatusFilter}
                onChange={(e) => {
                  setAttendeesStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2 sm:px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-xs sm:text-sm"
              >
                <option value="All">All Attendees Status</option>
                <option value="1st Time Guest">1st Time Guest</option>
                <option value="Regular Attender">Regular Attender</option>
              </select>

              {/* Date From - Enhanced with Clear Label */}
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3 sm:w-4 sm:h-4" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-8 sm:pl-10 pr-2 sm:pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-xs sm:text-sm"
                  title="From this Date (Date of Submission)"
                />
                <label className="absolute -top-2 left-2 bg-white px-1 text-xs text-gray-500">
                  From this Date
                </label>
              </div>

              {/* Date To - Enhanced with Clear Label */}
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3 sm:w-4 sm:h-4" />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-8 sm:pl-10 pr-2 sm:pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-xs sm:text-sm"
                  title="Up to this Date (Date of Submission)"
                />
                <label className="absolute -top-2 left-2 bg-white px-1 text-xs text-gray-500">
                  Up to this Date
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-2 sm:px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-xs sm:text-sm"
              >
                <option value="newest-first">Newest First</option>
                <option value="oldest-first">Oldest First</option>
                <option value="name-asc">Name (A-Z)</option>
                <option value="name-desc">Name (Z-A)</option>
              </select>

              {/* Export Button */}
              <button
                onClick={exportToCSV}
                disabled={filteredSubmissions.length === 0}
                className="flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Export CSV ({totalSubmissions} records)</span>
                <span className="sm:hidden">Export ({totalSubmissions})</span>
              </button>
            </div>

            {/* Interest Filters and Action Buttons Row */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
              {/* Interest Filters */}
              <div className="flex-1">
                <p className="text-xs sm:text-sm font-medium text-gray-700 mb-2">Filter by Information Requested:</p>
                <div className="flex flex-wrap gap-1 sm:gap-2">
                  {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map(interest => (
                    <button
                      key={interest}
                      onClick={() => handleInterestFilter(interest)}
                      className={`px-2 sm:px-3 py-1 rounded-full text-xs transition-colors duration-200 ${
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

              {/* Action Buttons - Improved Mobile */}
              <div className="flex gap-2 sm:gap-3 lg:ml-4">
                <button
                  onClick={() => setShowAddModal(true)}
                  className="flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200 text-xs sm:text-sm font-medium min-w-[60px] sm:min-w-[80px]"
                >
                  <Plus size={14} />
                  Add
                </button>
                
                <button
                  onClick={() => setShowEditModal(true)}
                  disabled={filteredSubmissions.length === 0}
                  className="flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-medium min-w-[60px] sm:min-w-[80px]"
                >
                  <Edit size={14} />
                  Edit
                </button>
                
                <button
                  onClick={() => setShowDeleteModal(true)}
                  disabled={filteredSubmissions.length === 0}
                  className="flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-medium min-w-[60px] sm:min-w-[80px]"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </div>

            {/* Date Filter Status Display - IMPROVED DESIGN */}
            {(dateFrom || dateTo) && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    <Calendar className="h-4 w-4 text-slate-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-slate-900 mb-1">
                      Date Filter Applied
                    </h4>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {dateFrom && dateTo ? (
                        <>Displaying submissions from <span className="font-medium">{dateFrom}</span> through <span className="font-medium">{dateTo}</span></>
                      ) : dateFrom ? (
                        <>Displaying submissions from <span className="font-medium">{dateFrom}</span> onwards</>
                      ) : (
                        <>Displaying submissions up to <span className="font-medium">{dateTo}</span></>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {totalSubmissions} {totalSubmissions === 1 ? 'submission' : 'submissions'} found matching the selected date range
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg sm:rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {loading && (
            <div className="flex items-center justify-center py-8 sm:py-12">
              <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 animate-spin text-teal-500" />
              <span className="ml-2 text-gray-600 text-sm sm:text-base">Loading submissions...</span>
            </div>
          )}

          {!loading && filteredSubmissions.length === 0 && !error && (
            <div className="flex items-center justify-center py-8 sm:py-12">
              <div className="text-center">
                <Users className="w-8 h-8 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-3 sm:mb-4" />
                <p className="text-gray-600 text-base sm:text-lg">No submissions found</p>
                <p className="text-gray-500 text-xs sm:text-sm">Try adjusting your filters or check back later</p>
              </div>
            </div>
          )}

          {!loading && filteredSubmissions.length > 0 && (
            <>
              {/* Desktop Table - Enhanced with Fixed Layout and Text Wrapping */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full table-fixed">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="w-40 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th className="w-36 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                      <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                      <th className="w-24 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                      <th className="w-28 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                      <th className="w-28 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                      <th className="w-40 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                      <th className="w-56 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
                      <th className="w-64 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredSubmissions.map((item, index) => (
                      <tr key={item.id} className={`hover:bg-gray-50 transition-colors duration-150 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-25'}`}>
                        <td className="px-4 py-4">
                          <div className="text-sm font-medium text-gray-900 break-words leading-tight">
                            {item.name}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-gray-900">
                            <div className="flex items-center gap-1 mb-1">
                              <Phone className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              <span className="break-all">{item.phone}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              <span className="text-xs break-all">{item.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            item.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {item.attendeesStatus}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-900">
                          {item.birthdate || '-'}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-900">
                          {item.dateOfBaptism || '-'}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-900">
                          {formatDate(item.dateOfSubmission)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-1">
                            {(item.infoRequested || []).map(interest => (
                              <span
                                key={interest}
                                className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getInterestPillColor(interest)}`}
                              >
                                {interest}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-gray-900 break-words leading-tight">
                            {item.address}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {item.prayerRequest ? (
                            <div>
                              <div className="text-sm text-gray-900 break-words leading-tight line-clamp-3">
                                {item.prayerRequest}
                              </div>
                              {item.prayerRequest.length > 100 && (
                                <button
                                  onClick={() => handlePrayerRequestClick(item.prayerRequest, item.name)}
                                  className="text-green-600 hover:text-green-800 text-xs mt-1 flex items-center gap-1 font-medium"
                                >
                                  <Eye className="w-3 h-3" />
                                  Read more
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400 italic text-sm">No prayer request</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards - Enhanced with Better Text Wrapping */}
              <div className="lg:hidden divide-y divide-gray-200">
                {filteredSubmissions.map((item) => (
                  <div key={item.id} className="p-3 sm:p-4 hover:bg-gray-50 transition-colors duration-150">
                    <div className="flex items-start justify-between mb-2 sm:mb-3">
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 text-sm break-words">{item.name}</h3>
                        <div className="flex items-center gap-1 mt-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          <span className="text-xs text-gray-600">{item.phone}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <Mail className="w-3 h-3 text-gray-400" />
                          <span className="text-xs text-gray-600 break-all">{item.email}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 sm:gap-2 ml-2">
                        <button
                          onClick={() => handleEdit(item)}
                          className="p-1.5 sm:p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit size={14} />
                        </button>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          item.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {item.attendeesStatus}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:gap-3 text-xs">
                      <div>
                        <span className="text-gray-500">Birthdate:</span>
                        <p className="text-gray-900">{item.birthdate || '-'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Baptism:</span>
                        <p className="text-gray-900">{item.dateOfBaptism || '-'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Submitted:</span>
                        <p className="text-gray-900">{formatDate(item.dateOfSubmission)}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Address:</span>
                        <p className="text-gray-900 break-words leading-tight">{item.address}</p>
                      </div>
                    </div>

                    {(item.infoRequested || []).length > 0 && (
                      <div className="mt-2 sm:mt-3">
                        <span className="text-xs text-gray-500">Interests:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(item.infoRequested || []).map(interest => (
                            <span
                              key={interest}
                              className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getInterestPillColor(interest)}`}
                            >
                              {interest}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {item.prayerRequest && (
                      <div className="mt-2 sm:mt-3">
                        <span className="text-xs text-gray-500">Prayer Request:</span>
                        <div className="mt-1">
                          <div className="text-xs text-gray-900 break-words leading-tight line-clamp-2">
                            {item.prayerRequest}
                          </div>
                          {item.prayerRequest.length > 100 && (
                            <button
                              onClick={() => handlePrayerRequestClick(item.prayerRequest, item.name)}
                              className="text-green-600 hover:text-green-800 text-xs mt-1 flex items-center gap-1 font-medium"
                            >
                              <Eye className="w-3 h-3" />
                              Read more
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Pagination - Improved Mobile */}
          {!loading && totalPages > 1 && (
            <div className="bg-white px-3 sm:px-4 lg:px-6 py-3 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-3 py-2 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-gray-700 flex items-center">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="ml-3 relative inline-flex items-center px-3 py-2 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-700">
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
                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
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
                            className={`relative inline-flex items-center px-3 sm:px-4 py-2 border text-xs sm:text-sm font-medium ${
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
                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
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

      {/* Modals */}
      <AddFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleAddSuccess}
      />

      <EditFormModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditingSubmission(null);
        }}
        onSuccess={handleEditSuccess}
        submissions={submissions}
        editingSubmission={editingSubmission}
        setEditingSubmission={setEditingSubmission}
      />

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={handleDeleteSuccess}
        submissions={submissions}
      />

      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        type={successType}
        count={deletedCount}
      />

      {/* Prayer Request Modal */}
      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest}
        userName={selectedUserName}
      />
    </div>
  );
};

export default AdminDashboard;