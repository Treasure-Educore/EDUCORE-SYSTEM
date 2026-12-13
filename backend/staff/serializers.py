from rest_framework import serializers
from accounts.models import User
from .models import Department, Subject, StaffProfile


class SubjectSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = Subject
        fields = ['id', 'name', 'code', 'department_name']


class DepartmentSerializer(serializers.ModelSerializer):
    subjects = SubjectSerializer(many=True, read_only=True)

    class Meta:
        model = Department
        fields = ['id', 'name', 'subjects']


class StaffListSerializer(serializers.ModelSerializer):
    """Serializer for GET /api/staff/ - returns camelCase for frontend"""
    fullName = serializers.CharField(source='user.name', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    role = serializers.CharField(source='user.role', read_only=True)
    subjects = serializers.SerializerMethodField()
    classTeacher = serializers.CharField(source='class_teacher_stream', read_only=True)
    department = serializers.CharField(source='department.name', read_only=True, default='')
    phone = serializers.CharField(read_only=True)

    class Meta:
        model = StaffProfile
        fields = ['id', 'fullName', 'email', 'role', 'tin', 'subjects', 'classTeacher', 'status', 'department', 'phone']

    def get_subjects(self, obj):
        """Return list of subject names, not objects"""
        return [subject.name for subject in obj.subjects.all()]


class StaffDetailSerializer(StaffListSerializer):
    """Serializer for GET /api/staff/{id}/ - everything the profile and edit forms need"""
    departmentId = serializers.UUIDField(source='department_id', read_only=True)
    subjectIds = serializers.SerializerMethodField()
    gender = serializers.CharField(read_only=True)
    bankAccount = serializers.CharField(source='bank_account', read_only=True)
    patronClub = serializers.CharField(source='patron_club', read_only=True)
    userId = serializers.UUIDField(source='user_id', read_only=True)

    class Meta(StaffListSerializer.Meta):
        fields = StaffListSerializer.Meta.fields + [
            'departmentId', 'subjectIds', 'gender', 'bankAccount', 'patronClub', 'userId', 'extra',
        ]

    def get_subjectIds(self, obj):
        return [str(subject.id) for subject in obj.subjects.all()]


MAX_EXTRA_BYTES = 20000


def _validate_extra(value):
    import json

    if not isinstance(value, dict):
        raise serializers.ValidationError('Must be an object.')
    if len(json.dumps(value)) > MAX_EXTRA_BYTES:
        raise serializers.ValidationError('Too large. Do not include files or images.')
    return value


class StaffCreateSerializer(serializers.Serializer):
    """Serializer for POST /api/staff/ - creates User and StaffProfile"""
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    gender = serializers.CharField(max_length=10, required=False, allow_blank=True)
    tin = serializers.CharField(max_length=20, required=False, allow_blank=True)
    bank_account = serializers.CharField(max_length=50, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=['teacher', 'dos', 'bursar', 'head_teacher', 'admin', 'non_teaching'])
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        required=False,
        allow_null=True
    )
    subject_ids = serializers.PrimaryKeyRelatedField(
        queryset=Subject.objects.all(),
        many=True,
        required=False
    )
    class_teacher_stream = serializers.CharField(max_length=20, required=False, allow_blank=True)
    patron_club = serializers.CharField(max_length=100, required=False, allow_blank=True)
    extra = serializers.JSONField(required=False)

    def validate_extra(self, value):
        return _validate_extra(value)

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value

    def create(self, validated_data):
        # Extract subject_ids before creating
        subject_ids = validated_data.pop('subject_ids', [])
        
        # Create User
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            name=validated_data['full_name'],
            role=validated_data['role']
        )
        
        # Create StaffProfile
        staff_profile = StaffProfile.objects.create(
            user=user,
            phone=validated_data.get('phone', ''),
            gender=validated_data.get('gender', ''),
            tin=validated_data.get('tin', ''),
            bank_account=validated_data.get('bank_account', ''),
            department=validated_data.get('department_id'),
            class_teacher_stream=validated_data.get('class_teacher_stream', ''),
            patron_club=validated_data.get('patron_club', ''),
            extra=validated_data.get('extra', {}),
        )
        
        # Add subjects
        if subject_ids:
            staff_profile.subjects.set(subject_ids)
        
        return staff_profile


class StaffUpdateSerializer(serializers.Serializer):
    """Serializer for PATCH /api/staff/{id}/ - updates User and StaffProfile"""
    full_name = serializers.CharField(max_length=255, required=False)
    email = serializers.EmailField(required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    gender = serializers.CharField(max_length=10, required=False, allow_blank=True)
    tin = serializers.CharField(max_length=20, required=False, allow_blank=True)
    bank_account = serializers.CharField(max_length=50, required=False, allow_blank=True)
    role = serializers.ChoiceField(
        choices=['teacher', 'dos', 'bursar', 'head_teacher', 'admin', 'non_teaching'],
        required=False
    )
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        required=False,
        allow_null=True
    )
    subject_ids = serializers.PrimaryKeyRelatedField(
        queryset=Subject.objects.all(),
        many=True,
        required=False
    )
    class_teacher_stream = serializers.CharField(max_length=20, required=False, allow_blank=True)
    patron_club = serializers.CharField(max_length=100, required=False, allow_blank=True)
    status = serializers.ChoiceField(
        choices=['Active', 'On Leave', 'Inactive'],
        required=False
    )
    extra = serializers.JSONField(required=False)

    def validate_extra(self, value):
        return _validate_extra(value)

    def validate_email(self, value):
        user_id = self.instance.user_id if self.instance else None
        if User.objects.filter(email__iexact=value).exclude(id=user_id).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value

    def update(self, instance, validated_data):
        # Extract subject_ids before updating
        subject_ids = validated_data.pop('subject_ids', None)
        
        # Update User fields
        user = instance.user
        if 'full_name' in validated_data:
            user.name = validated_data['full_name']
        if 'email' in validated_data:
            user.email = validated_data['email']
        if 'role' in validated_data:
            user.role = validated_data['role']
        user.save()
        
        # Update StaffProfile fields
        if 'phone' in validated_data:
            instance.phone = validated_data['phone']
        if 'gender' in validated_data:
            instance.gender = validated_data['gender']
        if 'tin' in validated_data:
            instance.tin = validated_data['tin']
        if 'bank_account' in validated_data:
            instance.bank_account = validated_data['bank_account']
        if 'department_id' in validated_data:
            instance.department = validated_data['department_id']
        if 'class_teacher_stream' in validated_data:
            instance.class_teacher_stream = validated_data['class_teacher_stream']
        if 'patron_club' in validated_data:
            instance.patron_club = validated_data['patron_club']
        if 'status' in validated_data:
            instance.status = validated_data['status']
            # An inactive staff member can no longer sign in.
            should_be_active = validated_data['status'] != 'Inactive'
            if user.is_active != should_be_active:
                user.is_active = should_be_active
                user.save(update_fields=['is_active'])
        if 'extra' in validated_data:
            instance.extra = validated_data['extra']

        instance.save()
        
        # Update subjects
        if subject_ids is not None:
            instance.subjects.set(subject_ids)
        
        return instance