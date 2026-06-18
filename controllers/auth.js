const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');
const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Helper: map raw DB row to API shape (camelCase + _id)
function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    email: row.email,
    age: row.age,
    role: row.role,
    authProvider: row.auth_provider,
    profileImage: row.profile_image,
    profileImagePublicId: row.profile_image_public_id,
    specialization: row.specialization_id,
    experienceYears: row.experience_years,
    phone: row.phone,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapUserPublic(row) {
  if (!row) return null;
  const u = mapUser(row);
  delete u.password;
  return u;
}

const register = async (req, res) => {
  try {
    const { name, email, password, phone, age } = req.body;

    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return res.status(400).json({ message: 'البريد الإلكتروني مسجل مسبقًا' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const { data, error } = await supabase
      .from('users')
      .insert({
        name,
        email,
        password: hashedPassword,
        phone,
        age,
        role: 'patient',
        auth_provider: 'local'
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      _id: data.id,
      name: data.name,
      email: data.email,
      age: data.age,
      role: data.role,
      token: generateToken(data.id)
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (!user) {
      return res.status(401).json({ message: 'بريد إلكتروني أو كلمة مرور غير صحيحة' });
    }

    if (user.auth_provider !== 'local') {
      return res.status(401).json({ message: 'بريد إلكتروني أو كلمة مرور غير صحيحة' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'بريد إلكتروني أو كلمة مرور غير صحيحة' });
    }

    res.json({
      _id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      specialization: user.specialization_id,
      token: generateToken(user.id)
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getMe = async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.user._id)
      .maybeSingle();

    if (error) throw error;
    const u = mapUserPublic(user);

    // Populate specialization if present
    if (u.specialization) {
      const { data: spec } = await supabase
        .from('specializations')
        .select('id, name')
        .eq('id', u.specialization)
        .maybeSingle();
      if (spec) {
        u.specialization = { _id: spec.id, name: spec.name };
      }
    }

    res.json(u);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const googleAuth = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ message: 'رمز Google مطلوب' });
    }

    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, name } = payload;

    const { data: existing } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return res.json({
        _id: existing.id,
        name: existing.name,
        email: existing.email,
        role: existing.role,
        specialization: existing.specialization_id,
        token: generateToken(existing.id)
      });
    }

    const randomPassword = Math.random().toString(36).slice(-16);
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    const { data: newUser, error } = await supabase
      .from('users')
      .insert({
        name,
        email,
        password: hashedPassword,
        role: 'patient',
        auth_provider: 'google'
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      _id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      token: generateToken(newUser.id)
    });
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(400).json({ message: 'فشل المصادقة باستخدام Google' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name, age, phone, specialization, experienceYears } = req.body;
    const userId = req.user._id;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (age !== undefined) updateData.age = age;
    if (phone !== undefined) updateData.phone = phone;
    if (specialization !== undefined) updateData.specialization_id = specialization;
    if (experienceYears !== undefined) updateData.experience_years = experienceYears;

    const { data, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }

    res.json({
      success: true,
      message: 'تم تحديث الملف الشخصي بنجاح',
      user: mapUserPublic(data)
    });
  } catch (error) {
    console.error('Update profile error:', error);

    if (error.code === '23505') {
      return res.status(400).json({ success: false, message: 'البريد الإلكتروني مسجل مسبقاً' });
    }

    res.status(500).json({
      success: false,
      message: 'فشل تحديث الملف الشخصي',
      error: error.message
    });
  }
};

const completeProfile = async (req, res) => {
  try {
    const { age, phone } = req.body;
    const userId = req.user._id;

    if (!age) {
      return res.status(400).json({ success: false, message: 'العمر مطلوب' });
    }

    if (isNaN(age) || Number(age) < 1 || Number(age) > 150) {
      return res.status(400).json({ success: false, message: 'يرجى إدخال عمر صحيح بين 1 و 150' });
    }

    const updateData = { age };
    if (phone !== undefined) updateData.phone = phone;

    const { data, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
    }

    res.json({
      success: true,
      message: 'تم إكمال الملف الشخصي بنجاح',
      user: mapUserPublic(data)
    });
  } catch (error) {
    console.error('Complete profile error:', error);
    res.status(500).json({
      success: false,
      message: 'فشل إكمال الملف الشخصي',
      error: error.message
    });
  }
};

module.exports = { register, login, getMe, googleAuth, completeProfile, updateProfile };
