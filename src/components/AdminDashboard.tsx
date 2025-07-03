import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Download, LogOut, Eye, EyeOff, Calendar, Users, Mail, Phone, ArrowLeft, Loader2, RefreshCw, AlertCircle, Plus, Edit, Trash2, X, Menu } from 'lucide-react';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';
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
  const [expandedPrayer, setExpandedPrayer] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Mobile states
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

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
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [deletedCount, setDeletedCount] = useState(1);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter !== 'All' ? attendeesStatusFilter : '',
        dateFrom: dateFrom,
        dateTo: dateTo,
      };

      console.log('📋 Fetching submissions with params:', params);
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
        
        if (interestFilters.length > 0) {
          fetchedSubmissions = fetchedSubmissions.filter((submission: FormSubmission) =>
            interestFilters.some(filter => submission.infoRequested && submission.infoRequested.includes(filter))
          );
        }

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
      }
    } catch (err) {
      const errorMessage = 'Failed to connect to server. Please check your internet connection.';
      setError(errorMessage);
      setSubmissions([]);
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
        fetchSubmissions();
      }, 300);

      return () => clearTimeout(debounceTimer);
    }
  }, [searchTerm, isAuthenticated, fetchSubmissions]);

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

      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* Mobile Menu Button */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              >
                <Menu size={20} />
              </button>
              
              <div className="flex items-center gap-4">
                <img 
                  src="/images/logo1.png" 
                  alt="UPC Deparo Church Logo" 
                  className="h-8 w-8 sm:h-12 sm:w-12 object-contain"
                />
                <div className="hidden sm:block">
                  <h1 className="text-lg sm:text-2xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <p className="text-xs sm:text-sm text-gray-600">View Submitted Form Data</p>
                    <div className="text-xs text-gray-500">
                      Last refresh: {lastRefresh.toLocaleTimeString()} (Auto-refresh: 10 min)
                    </div>
                  </div>
                </div>
                <div className="sm:hidden">
                  <h1 className="text-lg font-bold text-gray-900">Admin</h1>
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

            {/* Mobile Action Buttons */}
            <div className="flex lg:hidden items-center gap-2">
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </button>
              <button
                onClick={handleLogout}
                className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut size={16} />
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
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-100 rounded-lg"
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
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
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
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-teal-100 rounded-lg">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Total Submissions</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /> : stats.totalSubmissions}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-blue-100 rounded-lg">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">First Time Guests</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /> : stats.firstTimeGuests}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-green-100 rounded-lg">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Regular Attenders</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /> : stats.regularAttenders}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-purple-100 rounded-lg">
                <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">Prayer Requests</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900">
                  {loading ? <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /> : stats.prayerRequests}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Actions</h2>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200 text-sm sm:text-base"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add Information</span>
              <span className="sm:hidden">Add New</span>
            </button>
            
            <button
              onClick={() => setShowEditModal(true)}
              disabled={submissions.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              <Edit size={16} />
              <span className="hidden sm:inline">Update Information</span>
              <span className="sm:hidden">Edit</span>
            </button>
            
            <button
              onClick={() => setShowDeleteModal(true)}
              disabled={submissions.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              <Trash2 size={16} />
              <span className="hidden sm:inline">Delete Selected</span>
              <span className="sm:hidden">Delete</span>
            </button>
          </div>
        </div>

        {/* Filter Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Filters & Search</h2>
            </div>
            <button
              onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              className="lg:hidden p-2 text-gray-600 hover:text-gray-900"
            >
              {isMobileFiltersOpen ? <X size={20} /> : <Filter size={20} />}
            </button>
          </div>
          
          <div className={`space-y-4 ${isMobileFiltersOpen ? 'block' : 'hidden lg:block'}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Search */}
              <div className="relative sm:col-span-2 lg:col-span-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search name, email, phone..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                />
              </div>

              {/* Attendees Status Filter */}
              <select
                value={attendeesStatusFilter}
                onChange={(e) => {
                  setAttendeesStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                <option value="All">All Attendees Status</option>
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
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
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
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                  placeholder="To Date"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                <option value="newest-first">Newest First</option>
                <option value="oldest-first">Oldest First</option>
                <option value="name-asc">Name (A-Z)</option>
                <option value="name-desc">Name (Z-A)</option>
              </select>

              {/* Export Button */}
              <button
                onClick={exportToCSV}
                disabled={submissions.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                <Download size={16} />
                <span className="hidden sm:inline">Export CSV ({submissions.length} records)</span>
                <span className="sm:hidden">Export ({submissions.length})</span>
              </button>
            </div>

            {/* Interest Filters */}
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Filter by Information Requested:</p>
              <div className="grid grid-cols-2 lg:flex lg:flex-wrap gap-2">
                {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map(interest => (
                  <button
                    key={interest}
                    onClick={() => handleInterestFilter(interest)}
                    className={`px-3 py-1 rounded-full text-xs sm:text-sm transition-colors duration-200 ${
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
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
              <span className="ml-2 text-gray-600">Loading submissions...</span>
            </div>
          )}

          {!loading && submissions.length === 0 && !error && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 text-lg">No submissions found</p>
                <p className="text-gray-500 text-sm">Try adjusting your filters or check back later</p>
              </div>
            </div>
          )}

          {!loading && submissions.length > 0 && (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {submissions.map((item, index) => (
                      <tr key={item.id} className={`hover:bg-gray-50 transition-colors duration-150 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-25'}`}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button
                            onClick={() => handleEdit(item)}
                            className="text-blue-600 hover:text-blue-800 mr-3"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                        </td>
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
                            item.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {item.attendeesStatus}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.birthdate || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.dateOfBaptism || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(item.dateOfSubmission)}
                        </td>
                        <td className="px-6 py-4">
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

              {/* Mobile Cards */}
              <div className="lg:hidden divide-y divide-gray-200">
                {submissions.map((item) => (
                  <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors duration-150">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 text-sm">{item.name}</h3>
                        <div className="flex items-center gap-1 mt-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          <span className="text-xs text-gray-600">{item.phone}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <Mail className="w-3 h-3 text-gray-400" />
                          <span className="text-xs text-gray-600">{item.email}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(item)}
                          className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit size={16} />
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

                    <div className="grid grid-cols-2 gap-3 text-xs">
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
                        <p className="text-gray-900 truncate" title={item.address}>{item.address}</p>
                      </div>
                    </div>

                    {(item.infoRequested || []).length > 0 && (
                      <div className="mt-3">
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
                      <div className="mt-3">
                        <span className="text-xs text-gray-500">Prayer Request:</span>
                        <div className="mt-1">
                          <div className={`text-xs text-gray-900 ${expandedPrayer === item.id ? '' : 'line-clamp-2'}`}>
                            {item.prayerRequest}
                          </div>
                          {item.prayerRequest.length > 100 && (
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
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Pagination */}
          {!loading && totalPages > 1 && (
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
                  <span className="text-sm text-gray-700 flex items-center">
                    Page {currentPage} of {totalPages}
                  </span>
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
    </div>
  );
};

export default AdminDashboard;